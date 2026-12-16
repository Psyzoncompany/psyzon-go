"use client";
import dynamic from "next/dynamic";
import { orderDtfStatus, type OrderDtfStatus } from "../../order-model";
export const OrderPhotoField = dynamic(() => import("../../OrderPhotoField"), {
  ssr: false,
});

export function OrderDtfField({ value = "none" }: { value?: OrderDtfStatus }) {
  return (
    <label className="full">
      DTF
      <select name="dtfStatus" aria-label="DTF" defaultValue={value}>
        {Object.entries(orderDtfStatus).map(([status, label]) => (
          <option key={status} value={status}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
