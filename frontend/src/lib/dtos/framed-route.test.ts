import { describe, test, expect } from "vitest";
import {
  FRAMED_ROUTE_LIMIT_MESSAGE,
  buildIpv4FrameRouteList,
  ipv4CidrError,
  parseIpv4FrameRouteList,
} from "./framed-route";
import {
  FlowsMapperImpl,
  SubscriptionMapperImpl,
  defaultSubscriptionDTO,
  type SubscriptionDTO,
} from "./subscription";
import {
  FlowsMapperImpl as ProfileFlowsMapperImpl,
  ProfileMapperImpl,
  defaultProfileDTO,
} from "./profile";
import { zodResolver } from "@hookform/resolvers/zod";
import { profileDTOSchema } from "./profile";
import { subscriptionDTOSchema } from "./subscription";

// Same resolver the subscriber form uses (src/hooks/subscription-form.tsx).
const resolveSubscriberForm = zodResolver(subscriptionDTOSchema);

const ROUTE = "192.168.10.0/24";

describe("ipv4CidrError", () => {
  test.each(["192.168.10.0/24", "10.0.0.0/8", "203.0.113.7/32", "0.0.0.0/1"])("accepts %s", (v) => {
    expect(ipv4CidrError(v)).toBeUndefined();
  });

  test.each([
    ["", "CIDR form"],
    ["192.168.10.0", "CIDR form"],
    ["192.168.10.0/", "CIDR form"],
    ["2001:db8::/32", "CIDR form"],
    ["192.168.10.0/24 ", "CIDR form"],
    ["256.1.1.0/24", "between 0 and 255"],
    ["10.0.0.0/0", "between 1 and 32"],
    ["10.0.0.0/33", "between 1 and 32"],
    ["192.168.10.5/24", "did you mean 192.168.10.0/24"],
  ])("rejects %j", (v, msg) => {
    expect(ipv4CidrError(v)).toContain(msg);
  });
});

describe("framed route conversion", () => {
  test("empty list is omitted from the API object", () => {
    expect(buildIpv4FrameRouteList([])).toBeUndefined();
    expect(buildIpv4FrameRouteList(undefined)).toBeUndefined();
  });

  test("routes are stored as [{ ipv4Mask }]", () => {
    expect(buildIpv4FrameRouteList([{ ipv4Mask: ROUTE }])).toEqual([{ ipv4Mask: ROUTE }]);
  });

  test("parse keeps every stored entry (over-limit data stays visible)", () => {
    const stored = [{ ipv4Mask: ROUTE }, { ipv4Mask: "192.168.20.0/24" }];
    expect(parseIpv4FrameRouteList(stored)).toEqual(stored);
    expect(parseIpv4FrameRouteList(undefined)).toEqual([]);
  });
});

const withRoutes = (routes: string[]): SubscriptionDTO => {
  const dto = defaultSubscriptionDTO();
  dto.SnssaiConfigurations[0].dnnConfigurations["internet"].ipv4FrameRouteList = routes.map((r) => ({
    ipv4Mask: r,
  }));
  return dto;
};

describe("subscriber framed route", () => {
  const mapper = () => new SubscriptionMapperImpl(new FlowsMapperImpl());

  test("build writes ipv4FrameRouteList into smData", () => {
    const sub = mapper().mapFromDto(withRoutes([ROUTE]));
    const dnn = sub.SessionManagementSubscriptionData[0].dnnConfigurations!["internet"];
    expect(dnn.ipv4FrameRouteList).toEqual([{ ipv4Mask: ROUTE }]);
    // other DNN without a route: field is absent, not an empty array
    const other = sub.SessionManagementSubscriptionData[1].dnnConfigurations!["internet"];
    expect("ipv4FrameRouteList" in other && other.ipv4FrameRouteList !== undefined).toBe(false);
    expect(JSON.parse(JSON.stringify(other))).not.toHaveProperty("ipv4FrameRouteList");
  });

  test("editing another field keeps the route (API -> form -> API)", () => {
    const stored = mapper().mapFromDto(withRoutes([ROUTE]));
    const form = mapper().mapFromSubscription(JSON.parse(JSON.stringify(stored)));
    form.SnssaiConfigurations[0].dnnConfigurations["internet"].sessionAmbr.uplink = "300 Mbps";
    form.SnssaiConfigurations[0].dnnConfigurations["internet"].default5qi = 8;
    const saved = mapper().mapFromDto(form);
    const dnn = saved.SessionManagementSubscriptionData[0].dnnConfigurations!["internet"];
    expect(dnn.ipv4FrameRouteList).toEqual([{ ipv4Mask: ROUTE }]);
    expect(dnn.sessionAmbr?.uplink).toBe("300 Mbps");
  });

  test("form resolver accepts one route", async () => {
    const r = await resolveSubscriberForm(withRoutes([ROUTE]), undefined, { shouldUseNativeValidation: false, fields: {} });
    expect(r.errors).toEqual({});
  });

  test("form resolver blocks a second route with the V1 message", async () => {
    const r = await resolveSubscriberForm(withRoutes([ROUTE, "192.168.20.0/24"]), undefined, {
      shouldUseNativeValidation: false,
      fields: {},
    });
    const err = (r.errors as any).SnssaiConfigurations[0].dnnConfigurations.internet.ipv4FrameRouteList;
    expect(err.message).toBe(FRAMED_ROUTE_LIMIT_MESSAGE);
  });

  test("form resolver rejects an invalid CIDR", async () => {
    const r = await resolveSubscriberForm(withRoutes(["192.168.10.1/24"]), undefined, {
      shouldUseNativeValidation: false,
      fields: {},
    });
    const err = (r.errors as any).SnssaiConfigurations[0].dnnConfigurations.internet.ipv4FrameRouteList[0].ipv4Mask;
    expect(err.message).toContain("did you mean 192.168.10.0/24");
  });
});

describe("profile framed route", () => {
  const mapper = () => new ProfileMapperImpl(new ProfileFlowsMapperImpl());

  test("round trip keeps the route", () => {
    const dto = defaultProfileDTO();
    dto.SnssaiConfigurations[0].dnnConfigurations["internet"].ipv4FrameRouteList = [{ ipv4Mask: ROUTE }];
    const stored = mapper().mapFromDto(dto);
    expect(
      stored.SessionManagementSubscriptionData[0].dnnConfigurations!["internet"].ipv4FrameRouteList,
    ).toEqual([{ ipv4Mask: ROUTE }]);
    const back = mapper().mapFromProfile(JSON.parse(JSON.stringify(stored)));
    expect(back.SnssaiConfigurations[0].dnnConfigurations["internet"].ipv4FrameRouteList).toEqual([
      { ipv4Mask: ROUTE },
    ]);
  });

  test("profile route carries into a subscriber created from it", () => {
    const dto = defaultProfileDTO();
    dto.SnssaiConfigurations[0].dnnConfigurations["internet"].ipv4FrameRouteList = [{ ipv4Mask: ROUTE }];
    const fromProfile = mapper().mapFromProfile(JSON.parse(JSON.stringify(mapper().mapFromDto(dto))));
    // SubscriberCreate does reset({ ...basicInfo, ...profile })
    const subDto = { ...defaultSubscriptionDTO(), ...fromProfile } as SubscriptionDTO;
    const sub = new SubscriptionMapperImpl(new FlowsMapperImpl()).mapFromDto(subDto);
    expect(
      sub.SessionManagementSubscriptionData[0].dnnConfigurations!["internet"].ipv4FrameRouteList,
    ).toEqual([{ ipv4Mask: ROUTE }]);
  });

  test("profile form resolver blocks a second route", async () => {
    const dto = defaultProfileDTO();
    dto.SnssaiConfigurations[0].dnnConfigurations["internet"].ipv4FrameRouteList = [
      { ipv4Mask: ROUTE },
      { ipv4Mask: "192.168.20.0/24" },
    ];
    const r = await zodResolver(profileDTOSchema)(dto, undefined, { shouldUseNativeValidation: false, fields: {} });
    const err = (r.errors as any).SnssaiConfigurations[0].dnnConfigurations.internet.ipv4FrameRouteList;
    expect(err.message).toBe(FRAMED_ROUTE_LIMIT_MESSAGE);
  });
});
