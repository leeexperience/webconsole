import { z } from "zod";
import { FrameRouteInfo } from "../../api";

// Framed routes (TS 29.503 FrameRouteInfo): IPv4 networks behind the UE that are
// routed through its PDU session, e.g. a branch LAN behind a CPE.

/** The SMF framed-route implementation (V1) accepts at most one IPv4 prefix per DNN. */
export const MAX_IPV4_FRAMED_ROUTES = 1;
export const FRAMED_ROUTE_LIMIT_MESSAGE =
  "The current SMF (V1) supports only one IPv4 framed route per DNN.";

const IPV4_CIDR = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/;

/**
 * Validates an IPv4 prefix in canonical CIDR form ("192.168.10.0/24").
 * Returns an error message, or undefined when valid.
 */
export function ipv4CidrError(value: string): string | undefined {
  const m = IPV4_CIDR.exec(value);
  if (!m) {
    return "Enter an IPv4 network in CIDR form, e.g. 192.168.10.0/24";
  }
  const octets = m.slice(1, 5).map(Number);
  const bits = Number(m[5]);
  if (octets.some((o) => o > 255)) {
    return "Each IPv4 octet must be between 0 and 255";
  }
  if (bits < 1 || bits > 32) {
    return "Prefix length must be between 1 and 32";
  }
  const addr = ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
  const mask = bits === 32 ? 0xffffffff : (~(0xffffffff >>> bits)) >>> 0;
  const network = (addr & mask) >>> 0;
  if (network !== addr) {
    const n = [24, 16, 8, 0].map((s) => (network >>> s) & 0xff).join(".");
    return `Host bits must be zero (did you mean ${n}/${bits}?)`;
  }
  return undefined;
}

export const frameRouteDTOSchema = z.object({
  ipv4Mask: z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      const error = ipv4CidrError(value);
      if (error) {
        ctx.addIssue({ code: "custom", message: error });
      }
    }),
});

export type FrameRouteDTO = z.infer<typeof frameRouteDTOSchema>;

export const ipv4FrameRouteListDTOSchema = z
  .array(frameRouteDTOSchema)
  .max(MAX_IPV4_FRAMED_ROUTES, { message: FRAMED_ROUTE_LIMIT_MESSAGE })
  .optional();

/** DTO -> API. Omits the field (undefined) when there are no routes. */
export function buildIpv4FrameRouteList(
  routes: FrameRouteDTO[] | undefined,
): FrameRouteInfo[] | undefined {
  const list = (routes ?? [])
    .map((r) => r.ipv4Mask.trim())
    .filter((mask) => mask !== "")
    .map((mask) => ({ ipv4Mask: mask }));
  return list.length > 0 ? list : undefined;
}

/** API -> DTO. Keeps every stored entry so that an over-limit list is shown, not silently dropped. */
export function parseIpv4FrameRouteList(routes: FrameRouteInfo[] | undefined): FrameRouteDTO[] {
  return (routes ?? []).map((r) => ({ ipv4Mask: r.ipv4Mask ?? "" }));
}

export const defaultFrameRoute = (): FrameRouteDTO => ({ ipv4Mask: "" });
