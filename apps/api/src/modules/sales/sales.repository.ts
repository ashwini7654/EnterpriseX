import { dbManager, DEFAULT_ORG_ID } from "../../db/client";

export interface SalesOrder {
  id: string;
  orderNumber: string;
  customer: string;
  orderDate: string;
  fulfillmentStatus: "Delivered" | "In Transit" | "Allocated" | "Draft";
  status: "Draft" | "Pending Approval" | "Approved" | "Posted" | "Paid" | "Cancelled";
  totalAmount: number;
  owner: string;
}

class SalesRepository {
  private orders: SalesOrder[] = [
    {
      id: "so-1",
      orderNumber: "SO-2026-1192",
      customer: "Helios Aerospace Corp",
      orderDate: "2026-12-22",
      fulfillmentStatus: "Allocated",
      status: "Approved",
      totalAmount: 84500,
      owner: "Julian Mercer",
    },
    {
      id: "so-2",
      orderNumber: "SO-2026-1191",
      customer: "BioMed Dynamics",
      orderDate: "2026-12-20",
      fulfillmentStatus: "In Transit",
      status: "Posted",
      totalAmount: 42150,
      owner: "Julian Mercer",
    },
  ];

  async listOrders(organizationId = DEFAULT_ORG_ID): Promise<SalesOrder[]> {
    if (!dbManager.isConfigured()) {
      return [...this.orders];
    }
    const pool = dbManager.getPool();
    const { rows } = await pool.query<{
      id: string;
      order_number: string;
      customer_name: string;
      order_date: Date;
      fulfillment_status: SalesOrder["fulfillmentStatus"];
      status: SalesOrder["status"];
      total_amount: string;
      owner_name: string | null;
    }>(
      `SELECT so.id::text, so.order_number, so.customer_name, so.order_date,
              so.fulfillment_status, so.status, so.total_amount::text,
              u.full_name AS owner_name
       FROM sales_orders so
       LEFT JOIN users u ON u.id = so.owner_id
       WHERE so.organization_id = $1
       ORDER BY so.created_at DESC`,
      [organizationId]
    );
    return rows.map((r) => ({
      id: r.id,
      orderNumber: r.order_number,
      customer: r.customer_name,
      orderDate: new Date(r.order_date).toISOString().slice(0, 10),
      fulfillmentStatus: r.fulfillment_status,
      status: r.status,
      totalAmount: Number(r.total_amount),
      owner: r.owner_name ?? "Sales User",
    }));
  }

  async createOrder(order: SalesOrder, organizationId = DEFAULT_ORG_ID): Promise<SalesOrder> {
    if (!dbManager.isConfigured()) {
      this.orders.unshift(order);
      return order;
    }
    const pool = dbManager.getPool();
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO sales_orders
         (organization_id, order_number, customer_name, order_date, fulfillment_status, status, total_amount)
       VALUES ($1, $2, $3, $4::date, $5, $6, $7)
       RETURNING id::text`,
      [
        organizationId,
        order.orderNumber,
        order.customer,
        order.orderDate,
        order.fulfillmentStatus,
        order.status,
        order.totalAmount,
      ]
    );
    return { ...order, id: rows[0].id };
  }
}

export const salesRepository = new SalesRepository();
