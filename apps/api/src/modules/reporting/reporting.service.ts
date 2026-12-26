import { procurementRepository } from "../procurement/procurement.repository";
import { inventoryRepository } from "../inventory/inventory.repository";
import { invoicingRepository } from "../invoicing/invoicing.repository";
import { financeRepository } from "../finance/finance.repository";
import { approvalsRepository } from "../approvals/approvals.repository";

export const reportingService = {
  async getExecutiveKpis() {
    const [pos, warehouses, invoices, accounts, approvals] = await Promise.all([
      procurementRepository.listPurchaseOrders(),
      inventoryRepository.listWarehouses(),
      invoicingRepository.listInvoices(),
      financeRepository.listAccounts(),
      approvalsRepository.listAll(),
    ]);

    const openPoTotal = pos
      .filter((p) => p.status !== "Cancelled" && p.status !== "Paid")
      .reduce((sum, p) => sum + p.totalAmount, 0);

    const inventoryValue = warehouses.reduce((sum, w) => sum + w.totalValue, 0);

    const arOutstanding = invoices.reduce(
      (sum, i) => sum + (i.amount - i.paidAmount),
      0
    );

    const cashAccount = accounts.find((a) => a.code === "1100");
    const apAccount = accounts.find((a) => a.code === "2100");

    const pendingApprovals = approvals.filter(
      (a) => a.status === "Pending Approval"
    ).length;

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

  async getCrossModuleSummary() {
    const [
      vendors,
      purchaseOrders,
      goodsReceipts,
      warehouses,
      movements,
      invoices,
      payments,
      accounts,
      journalEntries,
      periods,
    ] = await Promise.all([
      procurementRepository.listVendors(),
      procurementRepository.listPurchaseOrders(),
      procurementRepository.listGoodsReceipts(),
      inventoryRepository.listWarehouses(),
      inventoryRepository.listMovements(),
      invoicingRepository.listInvoices(),
      invoicingRepository.listPayments(),
      financeRepository.listAccounts(),
      financeRepository.listJournalEntries(),
      financeRepository.listPeriods(),
    ]);

    return {
      procurement: {
        vendors: vendors.length,
        purchaseOrders: purchaseOrders.length,
        goodsReceipts: goodsReceipts.length,
      },
      inventory: {
        warehouses: warehouses.length,
        movements: movements.length,
      },
      invoicing: {
        invoices: invoices.length,
        payments: payments.length,
      },
      finance: {
        accounts: accounts.length,
        journalEntries: journalEntries.length,
        periods: periods.length,
      },
    };
  },
};
