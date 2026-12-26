import { AppError } from "../../middleware/errorHandler";
import { paginateAndFilter, PaginationQuery } from "../../lib/pagination";
import {
  CreatePurchaseOrderInput,
  CreateVendorInput,
} from "./procurement.schema";
import {
  procurementRepository,
  PurchaseOrder,
  Vendor,
} from "./procurement.repository";

export const procurementService = {
  async listVendors(query: Partial<PaginationQuery>) {
    const vendors = await procurementRepository.listVendors();
    return paginateAndFilter(
      vendors,
      query,
      (v, q) =>
        v.name.toLowerCase().includes(q) ||
        v.code.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q),
      (v) => v.status
    );
  },

  async createVendor(input: CreateVendorInput): Promise<Vendor> {
    const current = await procurementRepository.listVendors();
    const vendor: Vendor = {
      id: `v-${Date.now()}`,
      code: `VND-${1001 + current.length}`,
      name: input.name,
      category: input.category,
      email: input.email,
      paymentTerms: input.paymentTerms,
      status: "Pending Approval",
      spendYtd: 0,
      rating: 4.5,
      country: input.country,
    };
    return procurementRepository.createVendor(vendor);
  },

  async listPurchaseOrders(query: Partial<PaginationQuery>) {
    const orders = await procurementRepository.listPurchaseOrders();
    return paginateAndFilter(
      orders,
      query,
      (po, q) =>
        po.poNumber.toLowerCase().includes(q) ||
        po.vendorName.toLowerCase().includes(q),
      (po) => po.status
    );
  },

  async getPurchaseOrderById(id: string): Promise<PurchaseOrder> {
    const po = await procurementRepository.findPoById(id);
    if (!po) {
      throw new AppError(404, "PO_NOT_FOUND", `Purchase Order ${id} not found`);
    }
    return po;
  },

  async createPurchaseOrder(input: CreatePurchaseOrderInput): Promise<PurchaseOrder> {
    const vendor = await procurementRepository.findVendorById(input.vendorId);
    if (!vendor) {
      throw new AppError(
        404,
        "VENDOR_NOT_FOUND",
        `Vendor ${input.vendorId} not found`
      );
    }
    const current = await procurementRepository.listPurchaseOrders();
    const totalAmount = input.lines.reduce(
      (sum, l) => sum + l.qty * l.unitPrice,
      0
    );

    const po: PurchaseOrder = {
      id: `po-${Date.now()}`,
      poNumber: `PO-2026-0${842 + current.length}`,
      vendorId: vendor.id,
      vendorName: vendor.name,
      warehouse: input.warehouse,
      orderDate: new Date().toISOString().slice(0, 10),
      expectedDate: input.expectedDate,
      status: input.status,
      requestedBy: input.requestedBy,
      lines: input.lines,
      totalAmount,
    };

    return procurementRepository.createPurchaseOrder(po);
  },

  async listGoodsReceipts(query: Partial<PaginationQuery>) {
    const receipts = await procurementRepository.listGoodsReceipts();
    return paginateAndFilter(
      receipts,
      query,
      (g, q) =>
        g.grnNumber.toLowerCase().includes(q) ||
        g.poNumber.toLowerCase().includes(q) ||
        g.vendorName.toLowerCase().includes(q),
      (g) => g.status
    );
  },
};
