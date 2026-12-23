import { Renderer } from "@freelensapp/extensions";
import * as MobxReact from "mobx-react";
import React from "react";
import { HelmChart } from "../../../k8s/fluxcd/source/helmchart-v1";
import { withServedApiVersion } from "../../../k8s/fluxcd/utils";
import { BadgeSuspended } from "../../badge-suspended";
import { CopyableValue } from "../../copyable-value";
import { StatusArtifact } from "../../status-artifact";

const { observer } = MobxReact;

const {
  Component: { BadgeBoolean, DrawerItem, DrawerTitle, DurationAbsoluteTimestamp, LinkToObject, LinkToSecret },
} = Renderer;

export const HelmChartDetails: React.FC<Renderer.Component.KubeObjectDetailsProps<HelmChart>> = observer((props) => {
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
      <DrawerItem name="Interval">{object.spec.interval}</DrawerItem>
      <DrawerItem name="Chart">{object.spec.chart}</DrawerItem>
      <DrawerItem name="Observed Chart Name" hidden={!object.status?.observedChartName}>
        {object.status?.observedChartName}
      </DrawerItem>
      <DrawerItem name="Version">{object.spec.version ?? "*"}</DrawerItem>
      <DrawerItem name="Reconcile Strategy">{object.spec.reconcileStrategy ?? "ChartVersion"}</DrawerItem>
      <DrawerItem name="Source">
        <LinkToObject objectRef={withServedApiVersion(object.spec.sourceRef)} object={object} />
      </DrawerItem>
      <DrawerItem name="Observed Source Artifact Revision" hidden={!object.status?.observedSourceArtifactRevision}>
        <CopyableValue value={object.status?.observedSourceArtifactRevision} />
      </DrawerItem>
      <DrawerItem name="Values Files" hidden={!object.spec.valuesFiles?.length}>
        {object.spec.valuesFiles?.map((file) => (
          <DrawerItem key={file} name="">
            {file}
          </DrawerItem>
        ))}
      </DrawerItem>
      <DrawerItem name="Observed Values Files" hidden={!object.status?.observedValuesFiles?.length}>
        {object.status?.observedValuesFiles?.map((file) => (
          <div key={file}>{file}</div>
        ))}
      </DrawerItem>
      <DrawerItem name="Ignore Missing Values Files" hidden={object.spec.ignoreMissingValuesFiles === undefined}>
        <BadgeBoolean value={object.spec.ignoreMissingValuesFiles} />
      </DrawerItem>

      {object.spec.verify && (
        <div>
          <DrawerTitle>Trusted Public Keys</DrawerTitle>
          <DrawerItem name="Provider">{object.spec.verify.provider}</DrawerItem>
          <DrawerItem name="Trusted Public Keys" hidden={!object.spec.verify.secretRef}>
            <LinkToSecret name={object.spec.verify.secretRef?.name} namespace={namespace} />
          </DrawerItem>
          <DrawerItem name="OIDC Identity" hidden={!object.spec.verify.matchOIDCIdentity?.length}>
            {object.spec.verify.matchOIDCIdentity?.map((match) => (
              <div key={Renderer.Util.createReactKey(match)}>
                <DrawerTitle>Match</DrawerTitle>
                <DrawerItem name="Issuer">{match.issuer}</DrawerItem>
                <DrawerItem name="Subject">{match.subject}</DrawerItem>
              </div>
            ))}
          </DrawerItem>
        </div>
      )}
      <DrawerItem name="Latest Artifact URL" hidden={!object.status?.url}>
        {object.status?.url}
      </DrawerItem>

      <StatusArtifact artifact={object.status?.artifact} />
    </div>
  );
});
