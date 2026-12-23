import { Renderer } from "@freelensapp/extensions";
import * as MobxReact from "mobx-react";
import React from "react";
import { HelmRepository } from "../../../k8s/fluxcd/source/helmrepository-v1";
import { BadgeBooleanInverted } from "../../badge-boolean-inverted";
import { BadgeSuspended } from "../../badge-suspended";
import { SecretRefCertificates } from "../../secret-ref-certificates";
import { StatusArtifact } from "../../status-artifact";

const { observer } = MobxReact;

const {
  Component: { BadgeBoolean, DrawerItem, DurationAbsoluteTimestamp, LinkToSecret },
} = Renderer;

export const HelmRepositoryDetails: React.FC<Renderer.Component.KubeObjectDetailsProps<HelmRepository>> = observer(
  (props) => {
    const { object } = props;
    const namespace = object.getNs();

    return (
      <div>
        <DrawerItem name="Suspended">
          <BadgeSuspended value={object.spec.suspend ?? false} />
        </DrawerItem>
        <DrawerItem name="Last Handled Reconcile At" hidden={!object.status?.lastHandledReconcileAt}>
          <DurationAbsoluteTimestamp timestamp={object.status?.lastHandledReconcileAt} />
        </DrawerItem>
        <DrawerItem name="Interval" hidden={!object.spec.interval}>
          {object.spec.interval}
        </DrawerItem>
        <DrawerItem name="Timeout">{object.spec.timeout ?? "60s"}</DrawerItem>
        <DrawerItem name="Type">{object.spec.type ?? "default"}</DrawerItem>
        <DrawerItem name="URL">{object.spec.url}</DrawerItem>
        <DrawerItem name="Authentication Provider" hidden={object.spec.type !== "oci" && !object.spec.provider}>
          {object.spec.provider ?? "generic"}
        </DrawerItem>
        <DrawerItem name="Authentication Credentials" hidden={!object.spec.secretRef}>
          <LinkToSecret name={object.spec.secretRef?.name} namespace={namespace} />
        </DrawerItem>
        <DrawerItem name="TLS Certificate" hidden={!object.spec.certSecretRef}>
          <LinkToSecret name={object.spec.certSecretRef?.name} namespace={namespace} />
        </DrawerItem>
        <DrawerItem name="Pass Credentials" hidden={object.spec.passCredentials === undefined}>
          <BadgeBoolean value={object.spec.passCredentials} />
        </DrawerItem>
        <DrawerItem name="Insecure Container Registry" hidden={object.spec.insecure === undefined}>
          <BadgeBooleanInverted value={object.spec.insecure} />
        </DrawerItem>
        <DrawerItem name="Latest Artifact URL" hidden={!object.status?.url}>
          {object.status?.url}
        </DrawerItem>

        <SecretRefCertificates secretRef={object.spec.certSecretRef} namespace={namespace} />

        <StatusArtifact artifact={object.status?.artifact} />
      </div>
    );
  },
);
