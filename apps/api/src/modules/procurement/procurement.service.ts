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
  listVendors(query: Partial<PaginationQuery>) {
    return paginateAndFilter(
      procurementRepository.listVendors(),
      query,
      (v, q) =>
        v.name.toLowerCase().includes(q) ||
        v.code.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q),
      (v) => v.status
    );
  },

  createVendor(input: CreateVendorInput): Vendor {
    const current = procurementRepository.listVendors();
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

  listPurchaseOrders(query: Partial<PaginationQuery>) {
    return paginateAndFilter(
      procurementRepository.listPurchaseOrders(),
      query,
      (po, q) =>
        po.poNumber.toLowerCase().includes(q) ||
        po.vendorName.toLowerCase().includes(q),
      (po) => po.status
    );
  },

  getPurchaseOrderById(id: string): PurchaseOrder {
    const po = procurementRepository.findPoById(id);
    if (!po) {
      throw new AppError(404, "PO_NOT_FOUND", `Purchase Order ${id} not found`);
    }
    return po;
  },

  createPurchaseOrder(input: CreatePurchaseOrderInput): PurchaseOrder {
    const vendor = procurementRepository.findVendorById(input.vendorId);
    if (!vendor) {
      throw new AppError(
        404,
        "VENDOR_NOT_FOUND",
        `Vendor ${input.vendorId} not found`
      );
    }
    const current = procurementRepository.listPurchaseOrders();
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

  listGoodsReceipts(query: Partial<PaginationQuery>) {
    return paginateAndFilter(
      procurementRepository.listGoodsReceipts(),
      query,
      (g, q) =>
        g.grnNumber.toLowerCase().includes(q) ||
        g.poNumber.toLowerCase().includes(q) ||
        g.vendorName.toLowerCase().includes(q),
      (g) => g.status
    );
  },
};
