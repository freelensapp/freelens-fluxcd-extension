import { Renderer } from "@freelensapp/extensions";

import type { ComponentType } from "react";

// The types of `ResourceMap` of Freelens 2.3.0, until `@freelensapp/extensions` has them. An older Freelens has no such
// component, and the extension then has no page with the map.
export interface ResourceMapKindRef {
  kind: string;
  /** Only its group counts. */
  apiVersion: string;
}

export interface ResourceMapRelated {
  ref: ResourceMapKindRef & { name: string; namespace?: string };
  label?: string;
  /** `from` for an object that names what is before it, such as a Kustomization that names its source. */
  direction?: "to" | "from";
}

export interface ResourceMapStatus {
  health: "ok" | "warning" | "error" | "unknown";
  status?: string;
}

export interface ResourceMapKind extends ResourceMapKindRef {
  onlyConnected?: boolean;
  /** The letters of the beads, at most four. */
  shortName?: string;
  relate?: (object: any) => ResourceMapRelated[];
  statusOf?: (object: any) => ResourceMapStatus;
  /** The status in at most five characters, for a bead whose color does not say enough. */
  shortStatusOf?: (object: any) => string | undefined;
  /** What the object is, such as its version, for a card with room for it. */
  detailOf?: (object: any) => string | undefined;
}

export interface ResourceMapProps {
  kinds: readonly ResourceMapKind[];
  /** The objects on the map, in place of every object of `kinds`. */
  objects?: readonly ResourceMapRelated["ref"][];
  /** The object whose details the map is in, which stands out on it. */
  current?: ResourceMapRelated["ref"];
  lanes?: readonly { title?: string; kinds: readonly ResourceMapKindRef[] }[];
  height?: number | "fill";
}

export const { ResourceMap } = Renderer.Component as { ResourceMap?: ComponentType<ResourceMapProps> };
