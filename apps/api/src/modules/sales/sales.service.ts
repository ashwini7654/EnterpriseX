import { paginateAndFilter, PaginationQuery } from "../../lib/pagination";
import { CreateSalesOrderInput } from "./sales.schema";
import { SalesOrder, salesRepository } from "./sales.repository";

export const salesService = {
  async listOrders(query: Partial<PaginationQuery>) {
    const orders = await salesRepository.listOrders();
    return paginateAndFilter(
      orders,
      query,
      (o, q) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customer.toLowerCase().includes(q),
      (o) => o.status
    );
  },

  async createOrder(input: CreateSalesOrderInput): Promise<SalesOrder> {
    const current = await salesRepository.listOrders();
    const order: SalesOrder = {
      id: `so-${Date.now()}`,
      orderNumber: `SO-2026-${1193 + current.length}`,
      customer: input.customer,
      orderDate: new Date().toISOString().slice(0, 10),
      fulfillmentStatus: "Allocated",
      status: "Approved",
      totalAmount: input.totalAmount,
      owner: input.owner,
    };
    return salesRepository.createOrder(order);
  },
};
