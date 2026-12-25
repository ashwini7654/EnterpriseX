import { procurementRepository } from "../procurement/procurement.repository";
import { inventoryRepository } from "../inventory/inventory.repository";
import { invoicingRepository } from "../invoicing/invoicing.repository";
import { financeRepository } from "../finance/finance.repository";
import { approvalsRepository } from "../approvals/approvals.repository";

export const reportingService = {
  getExecutiveKpis() {
    const pos = procurementRepository.listPurchaseOrders();
    const openPoTotal = pos
      .filter((p) => p.status !== "Cancelled" && p.status !== "Paid")
      .reduce((sum, p) => sum + p.totalAmount, 0);

    const warehouses = inventoryRepository.listWarehouses();
    const inventoryValue = warehouses.reduce((sum, w) => sum + w.totalValue, 0);

    const invoices = invoicingRepository.listInvoices();
    const arOutstanding = invoices.reduce(
      (sum, i) => sum + (i.amount - i.paidAmount),
      0
    );

    const accounts = financeRepository.listAccounts();
    const cashAccount = accounts.find((a) => a.code === "1100");
    const apAccount = accounts.find((a) => a.code === "2100");

    const pendingApprovals = approvalsRepository
      .listAll()
      .filter((a) => a.status === "Pending Approval").length;

    return {
      cashPosition: cashAccount?.balance ?? 2840000,
      openPoTotal,
      openPoCount: pos.filter((p) => p.status !== "Cancelled" && p.status !== "Paid").length,
      inventoryValue,
      warehouseCount: warehouses.length,
      arOutstanding,
      apBalance: apAccount?.balance ?? 642400,
      pendingApprovals,
      generatedAt: new Date().toISOString(),
    };
  },

  getCrossModuleSummary() {
    return {
      procurement: {
        vendors: procurementRepository.listVendors().length,
        purchaseOrders: procurementRepository.listPurchaseOrders().length,
        goodsReceipts: procurementRepository.listGoodsReceipts().length,
      },
      inventory: {
        warehouses: inventoryRepository.listWarehouses().length,
        movements: inventoryRepository.listMovements().length,
      },
      invoicing: {
        invoices: invoicingRepository.listInvoices().length,
        payments: invoicingRepository.listPayments().length,
      },
      finance: {
        accounts: financeRepository.listAccounts().length,
        journalEntries: financeRepository.listJournalEntries().length,
        periods: financeRepository.listPeriods().length,
      },
    };
  },
};
