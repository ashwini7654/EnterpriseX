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

  listOrders(): SalesOrder[] {
    return [...this.orders];
  }

  createOrder(order: SalesOrder): SalesOrder {
    this.orders.unshift(order);
    return order;
  }
}

export const salesRepository = new SalesRepository();
