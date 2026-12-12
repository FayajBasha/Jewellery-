import type { Config } from "@netlify/functions";
import { unauthorizedResponse, verifyAdminToken } from "./_auth.mts";
import { isValidIndianMobile, normalizeIndianMobile } from "./_db.mts";

function getEnv(name: string): string {
  try {
    return Netlify.env.get(name) || process.env[name] || "";
  } catch {
    return process.env[name] || "";
  }
}

export default async (req: Request) => {
  if (!verifyAdminToken(req)) return unauthorizedResponse();

  const waToken = getEnv("WHATSAPP_CLOUD_TOKEN");
  const waPhoneId = getEnv("WHATSAPP_PHONE_NUMBER_ID");
  const twSid = getEnv("TWILIO_ACCOUNT_SID");
  const twAuth = getEnv("TWILIO_AUTH_TOKEN");
  const twFrom = getEnv("TWILIO_FROM_NUMBER");
  const twWaFrom = getEnv("TWILIO_WHATSAPP_FROM");

  const hasWhatsAppCloud = Boolean(waToken && waPhoneId);
  const hasTwilio = Boolean(twSid && twAuth && twFrom);

  if (req.method === "GET") {
    const url = new URL(req.url);
    const checkMessageId = (url.searchParams.get("messageId") || "").trim();
    const providerParam = (url.searchParams.get("provider") || "").trim();
    if (checkMessageId && providerParam === "twilio" && hasTwilio) {
      try {
        const auth = Buffer.from(`${twSid}:${twAuth}`).toString("base64");
        const msgRes = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twSid)}/Messages/${encodeURIComponent(checkMessageId)}.json`,
          { headers: { Authorization: `Basic ${auth}` } }
        );
        const msgData = (await msgRes.json().catch(() => ({}))) as Record<string, any>;
        if (msgRes.ok) {
          return Response.json({
            ok: msgData.status !== "failed" && msgData.status !== "undelivered",
            status: msgData.status || "unknown",
            provider: "twilio",
            messageId: checkMessageId,
            error: msgData.error_message || undefined,
          });
        }
      } catch {
        // fall through cleanly
      }
    }
    return Response.json({
      providers: {
        whatsappCloudConfigured: hasWhatsAppCloud,
        twilioConfigured: hasTwilio,
      },
    });
  }

  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const phone10 = normalizeIndianMobile(body?.toPhone);
  const message = String(body?.message || "").trim();
  const channel = body?.channel === "sms" ? "sms" : "whatsapp";

  if (!isValidIndianMobile(phone10)) {
    return Response.json(
      { ok: false, status: "failed", error: "Customer does not have a valid 10-digit Indian mobile number." },
      { status: 400 }
    );
  }
  if (!message) {
    return Response.json(
      { ok: false, status: "failed", error: "Reminder message cannot be empty." },
      { status: 400 }
    );
  }

  const e164 = `+91${phone10}`;

  if (channel === "whatsapp" && hasWhatsAppCloud) {
    try {
      const res = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${waToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: `91${phone10}`,
            type: "text",
            text: { preview_url: true, body: message },
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (!res.ok) {
        const errCode = Number(data?.error?.code || 0);
        const status =
          res.status === 429 || errCode === 130429
            ? 429
            : res.status >= 400 && res.status < 500
              ? res.status
              : 502;
        return Response.json(
          {
            ok: false,
            status: "failed",
            provider: "whatsapp-cloud",
            error: data?.error?.message || `WhatsApp Cloud API returned ${res.status}`,
          },
          { status }
        );
      }
      const rawStatus = String(data?.messages?.[0]?.message_status || "accepted").toLowerCase();
      const mappedStatus =
        rawStatus === "sent" || rawStatus === "delivered" || rawStatus === "read"
          ? rawStatus
          : "accepted";
      return Response.json({
        ok: true,
        status: mappedStatus,
        provider: "whatsapp-cloud",
        channel,
        toPhone: e164,
        messageId: data?.messages?.[0]?.id || undefined,
        sentAt: new Date().toISOString(),
      });
    } catch (err: any) {
      return Response.json(
        { ok: false, status: "failed", provider: "whatsapp-cloud", error: err?.message || "Network error" },
        { status: 502 }
      );
    }
  }

  if (hasTwilio) {
    try {
      const fromNumber =
        channel === "whatsapp" ? twWaFrom || `whatsapp:${twFrom}` : twFrom;
      const toNumber = channel === "whatsapp" ? `whatsapp:${e164}` : e164;
      const auth = Buffer.from(`${twSid}:${twAuth}`).toString("base64");
      const form = new URLSearchParams({ From: fromNumber, To: toNumber, Body: message });
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twSid)}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form.toString(),
        }
      );
      const data = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (!res.ok) {
        const status = res.status === 429 ? 429 : res.status >= 400 && res.status < 500 ? res.status : 502;
        return Response.json(
          {
            ok: false,
            status: "failed",
            provider: "twilio",
            error: data?.message || `Twilio returned ${res.status}`,
          },
          { status }
        );
      }
      const twStatus = String(data?.status || "accepted").toLowerCase();
      const mappedStatus =
        twStatus === "sent" || twStatus === "delivered" || twStatus === "read"
          ? twStatus
          : "accepted";
      return Response.json({
        ok: true,
        status: mappedStatus,
        provider: "twilio",
        channel,
        toPhone: e164,
        messageId: data?.sid || undefined,
        sentAt: new Date().toISOString(),
      });
    } catch (err: any) {
      return Response.json(
        { ok: false, status: "failed", provider: "twilio", error: err?.message || "Network error" },
        { status: 502 }
      );
    }
  }

  return Response.json(
    {
      ok: false,
      status: "unconfigured",
      channel,
      error:
        "WhatsApp Business API / Twilio credentials are not configured on the server. Set WHATSAPP_CLOUD_TOKEN + WHATSAPP_PHONE_NUMBER_ID (or Twilio env variables) for Direct Send, or switch to 'Open App' for manual sending.",
    },
    { status: 501 }
  );
};

export const config: Config = {
  path: "/api/reminders",
};
