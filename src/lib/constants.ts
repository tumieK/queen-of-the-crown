import type { HairTexture, OrderStatus, PaymentStatus, Province } from "@prisma/client";

export const STORE_NAME = "Queen of the Crown";
export const CURRENCY = "ZAR";
export const MAX_QTY_PER_LINE = 20;
export const MAX_CART_LINES = 30;

export const TEXTURE_LABELS: Record<HairTexture, string> = {
  STRAIGHT: "Straight",
  BODY_WAVE: "Body Wave",
  DEEP_WAVE: "Deep Wave",
  WATER_WAVE: "Water Wave",
  LOOSE_WAVE: "Loose Wave",
  CURLY: "Curly",
  KINKY_CURLY: "Kinky Curly",
  KINKY_STRAIGHT: "Kinky Straight",
};
export const TEXTURES = Object.keys(TEXTURE_LABELS) as HairTexture[];

export const PROVINCE_LABELS: Record<Province, string> = {
  EASTERN_CAPE: "Eastern Cape",
  FREE_STATE: "Free State",
  GAUTENG: "Gauteng",
  KWAZULU_NATAL: "KwaZulu-Natal",
  LIMPOPO: "Limpopo",
  MPUMALANGA: "Mpumalanga",
  NORTH_WEST: "North West",
  NORTHERN_CAPE: "Northern Cape",
  WESTERN_CAPE: "Western Cape",
};
export const PROVINCES = Object.keys(PROVINCE_LABELS) as Province[];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: "Pending confirmation",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  READY_FOR_DISPATCH: "Ready for dispatch",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};
export const ORDER_STATUSES = Object.keys(ORDER_STATUS_LABELS) as OrderStatus[];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  NOT_REQUIRED_YET: "No online payment (order request)",
  AWAITING_PAYMENT: "Awaiting payment",
  PAID: "Paid",
  PARTIALLY_REFUNDED: "Partially refunded",
  REFUNDED: "Refunded",
  FAILED: "Failed",
};

export const LENGTH_OPTIONS = [8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 40];
