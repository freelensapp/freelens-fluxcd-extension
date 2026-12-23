import { Renderer } from "@freelensapp/extensions";
import * as MobxReact from "mobx-react";
import React from "react";
import { HelmRepository } from "../../../k8s/fluxcd/source/helmrepository-v1beta2";
import { BadgeSuspended } from "../../badge-suspended";
import { SecretRefCertificates } from "../../secret-ref-certificates";
import { StatusArtifact } from "../../status-artifact";

const { observer } = MobxReact;

const {
  Component: { BadgeBoolean, DrawerItem, LinkToSecret },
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
        <DrawerItem name="Interval">{object.spec.interval}</DrawerItem>
        <DrawerItem name="Timeout">{object.spec.timeout ?? "60s"}</DrawerItem>
        <DrawerItem name="Authentication Credentials" hidden={!object.spec.secretRef}>
          <LinkToSecret name={object.spec.secretRef?.name} namespace={namespace} />
        </DrawerItem>
        <DrawerItem name="TLS Certificate" hidden={!object.spec.certSecretRef}>
          <LinkToSecret name={object.spec.certSecretRef?.name} namespace={namespace} />
        </DrawerItem>
        <DrawerItem name="Pass Credentials" hidden={object.spec.passCredentials === undefined}>
          <BadgeBoolean value={object.spec.passCredentials} />
        </DrawerItem>

        <SecretRefCertificates secretRef={object.spec.certSecretRef} namespace={namespace} />

        <StatusArtifact artifact={object.status?.artifact} />
      </div>
    );
  },
);
