import { Renderer } from "@freelensapp/extensions";
import * as MobxReact from "mobx-react";
import React from "react";
import { Provider } from "../../../k8s/fluxcd/notification/provider-v1beta2";
import { BadgeSuspended } from "../../badge-suspended";
import { SecretRefCertificates } from "../../secret-ref-certificates";

const { observer } = MobxReact;

const {
  Component: { DrawerItem, LinkToSecret },
} = Renderer;

export const ProviderDetails: React.FC<Renderer.Component.KubeObjectDetailsProps<Provider>> = observer((props) => {
  const { object } = props;
  const namespace = object.getNs();

  return (
    <div>
      <DrawerItem name="Suspended">
        <BadgeSuspended value={object.spec.suspend ?? false} />
      </DrawerItem>
      <DrawerItem name="Channel" hidden={!object.spec.channel}>
        {object.spec.channel}
      </DrawerItem>
      <DrawerItem name="Username" hidden={!object.spec.username}>
        {object.spec.username}
      </DrawerItem>
      <DrawerItem name="Address" hidden={!object.spec.address}>
        {object.spec.address}
      </DrawerItem>
      <DrawerItem name="Timeout" hidden={!object.spec.timeout}>
        {object.spec.timeout}
      </DrawerItem>
      <DrawerItem name="Proxy" hidden={!object.spec.proxy}>
        {object.spec.proxy}
      </DrawerItem>
      <DrawerItem name="Credentials" hidden={!object.spec.secretRef}>
        <LinkToSecret name={object.spec.secretRef?.name} namespace={namespace} />
      </DrawerItem>
      <DrawerItem name="TLS Certificate" hidden={!object.spec.certSecretRef}>
        <LinkToSecret name={object.spec.certSecretRef?.name} namespace={namespace} />
      </DrawerItem>

      <SecretRefCertificates secretRef={object.spec.certSecretRef} namespace={namespace} />
    </div>
  );
});
