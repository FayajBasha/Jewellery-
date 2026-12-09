import type { Config, Context } from "@netlify/functions";
import { unauthorizedResponse, verifyAdminToken } from "./_auth.mts";
import { readInquiries, writeInquiries, type StoredInquiry } from "./_db.mts";

export default async (req: Request, context: Context) => {
  const idParam = context.params?.id ? Number(context.params.id) : null;

  if (req.method === "GET") {
    if (!verifyAdminToken(req)) return unauthorizedResponse();
    const list = await readInquiries();
    return Response.json(list);
  }

  if (req.method === "POST") {
    const body = await req.json().catch(() => null);
    if (!body?.customerName || !body?.phone) {
      return Response.json({ error: "Name and phone number are required." }, { status: 400 });
    }

    const list = await readInquiries();
    const nextId = list.reduce((m, i) => Math.max(m, i.id), 0) + 1;
    const itemSkus = Array.isArray(body.itemSkus) ? body.itemSkus : [];
    const created: StoredInquiry = {
      id: nextId,
      customerName: String(body.customerName).trim(),
      phone: String(body.phone).trim(),
      preferredDate: String(body.preferredDate || "").trim(),
      itemSkus,
      notes: String(body.notes || "").trim(),
      createdAt: new Date().toISOString(),
    };

    list.unshift(created);
    await writeInquiries(list.slice(0, 200));
    return Response.json(created, { status: 201 });
  }

  if (req.method === "DELETE") {
    if (!verifyAdminToken(req)) return unauthorizedResponse();
    if (!idParam || !Number.isFinite(idParam)) {
      return Response.json({ error: "Visit ID is required." }, { status: 400 });
    }
    const list = await readInquiries();
    const next = list.filter((inq) => inq.id !== idParam);
    if (next.length === list.length) {
      return Response.json({ error: "Visit inquiry not found." }, { status: 404 });
    }
    await writeInquiries(next);
    return Response.json({ deleted: true, id: idParam });
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: ["/api/inquiries", "/api/inquiries/:id"],
};
