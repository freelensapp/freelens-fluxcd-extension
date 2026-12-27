import { Renderer } from "@freelensapp/extensions";
import * as MobxReact from "mobx-react";
import { ResourceMap } from "./resource-map";
import { resourceMapKinds, resourceMapLanes } from "./resource-map-kinds";
import { inventoryResourceRefToObjectRef } from "./status-inventory";

import type { ResourceInventory } from "../k8s/fluxcd/types";
import type { ResourceMapKind, ResourceMapRelated } from "./resource-map";

const { observer } = MobxReact;

const {
  Component: { DrawerTitle },
} = Renderer;

type ObjectWithInventory = Renderer.K8sApi.LensExtensionKubeObject<any, { inventory?: ResourceInventory }, any>;

const getInventoryRefs = (object: ObjectWithInventory): ResourceMapRelated["ref"][] =>
  (object.status?.inventory?.entries ?? []).flatMap((entry) => {
    const ref = inventoryResourceRefToObjectRef(entry);

    // The namespace of an object without one is empty in the inventory.
    return ref?.apiVersion ? [{ ...ref, apiVersion: ref.apiVersion, namespace: ref.namespace || undefined }] : [];
  });

/** The kinds of the map of an object and of what it applied, each with what the Resource Map page knows about it. */
export const getInventoryMapKinds = (object: ObjectWithInventory): ResourceMapKind[] => {
  const kinds = new Set([object.kind, ...getInventoryRefs(object).map(({ kind }) => kind)]);

  return [
    {
      kind: object.kind,
      apiVersion: object.apiVersion,
      relate: (other: ObjectWithInventory) =>
        other.getId() === object.getId() ? getInventoryRefs(other).map((ref) => ({ ref, label: "applies" })) : [],
    },
    ...resourceMapKinds.filter(({ kind }) => kinds.has(kind)),
  ];
};

export interface StatusInventoryMapProps {
  object: ObjectWithInventory;
}

/** The map of an object and of what it applied, on a Freelens that has the component for it. */
export const StatusInventoryMap: React.FC<StatusInventoryMapProps> = observer(({ object }) => {
  const refs = getInventoryRefs(object);

  if (!ResourceMap || !refs.length) return null;

  const { kind, apiVersion } = object;
  const current = { kind, apiVersion, name: object.getName(), namespace: object.getNs() };

  return (
    <div>
      <DrawerTitle>Resource Map</DrawerTitle>
      <ResourceMap
        kinds={getInventoryMapKinds(object)}
        lanes={resourceMapLanes}
        objects={[current, ...refs]}
        current={current}
      />
    </div>
  );
});
