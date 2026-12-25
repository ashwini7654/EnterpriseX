export interface ApprovalItem {
  id: string;
  reference: string;
  type: "Purchase Order" | "Vendor Onboarding" | "Journal Entry" | "Stock Adjustment";
  requester: string;
  department: string;
  amount: number;
  submittedDate: string;
  status: "Pending Approval" | "Approved" | "Cancelled";
  summary: string;
}

class ApprovalsRepository {
  private items: ApprovalItem[] = [
    {
      id: "apr-1",
      reference: "PO-2026-0841",
      type: "Purchase Order",
      requester: "Marcus Thorne",
      department: "Hardware Manufacturing",
      amount: 29800,
      submittedDate: "2026-12-18",
      status: "Pending Approval",
      summary: "Apex Precision Components — 120x Aluminum Chassis + 40x Servo Actuators",
    },
    {
      id: "apr-2",
      reference: "VND-1004",
      type: "Vendor Onboarding",
      requester: "Marcus Thorne",
      department: "Supply Chain",
      amount: 0,
      submittedDate: "2026-12-20",
      status: "Pending Approval",
      summary: "Meridian Packaging Systems — Net 15 terms & compliance verification",
    },
  ];

  listAll(): ApprovalItem[] {
    return [...this.items];
  }

  findById(id: string): ApprovalItem | undefined {
    return this.items.find((i) => i.id === id || i.reference === id);
  }
}

export const approvalsRepository = new ApprovalsRepository();
