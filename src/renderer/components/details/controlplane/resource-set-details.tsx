import { Renderer } from "@freelensapp/extensions";
import * as MobxReact from "mobx-react";
import React from "react";
import { fluxOperatorReconcileAnnotation } from "../../../k8s/fluxcd/controlplane/types";
import { isReconcileDisabled } from "../../../k8s/fluxcd/utils";
import { BadgeSuspended } from "../../badge-suspended";
import { CopyableValue } from "../../copyable-value";
import { StatusHistory } from "../../status-history";
import { StatusInventory } from "../../status-inventory";
import { StatusInventoryMap } from "../../status-inventory-map";
import { YamlDump } from "../../yaml-dump";
import styles from "./resource-set-details.module.scss";

import type { ResourceSet } from "../../../k8s/fluxcd/controlplane/resourceset-v1";

const { observer } = MobxReact;

const {
  Component: {
    Badge,
    BadgeBoolean,
    DrawerItem,
    DrawerItemLabels,
    DrawerTitle,
    DurationAbsoluteTimestamp,
    Icon,
    LinkToConfigMap,
    LinkToNamespace,
    LinkToObject,
    LinkToSecret,
    LinkToServiceAccount,
  },
} = Renderer;

// An external checksum reference has the form "Kind/namespace/name".
const ExternalChecksumRef: React.FC<{ value: string }> = ({ value }) => {
  const [kind, namespace, name, ...rest] = value.split("/");
  if (!name || rest.length > 0) {
    return <>{value}</>;
  }
  switch (kind) {
    case "ConfigMap":
      return (
        <>
          {kind}: <LinkToConfigMap name={name} namespace={namespace} />
        </>
      );
    case "Secret":
      return (
        <>
          {kind}: <LinkToSecret name={name} namespace={namespace} />
        </>
      );
    default:
      return <>{value}</>;
  }
};

export const ResourceSetDetails: React.FC<Renderer.Component.KubeObjectDetailsProps<ResourceSet>> = observer(
  (props) => {
    const { object } = props;
    const namespace = object.getNs();

    return (
      <>
        <DrawerItem name="Suspended">
          <BadgeSuspended value={isReconcileDisabled(object, fluxOperatorReconcileAnnotation)} />
        </DrawerItem>
        <DrawerItem name="Reconciliation Interval">
          {object.metadata.annotations?.["fluxcd.controlplane.io/reconcileEvery"] ?? "1h (default)"}
        </DrawerItem>
        <DrawerItem name="Reconciliation Timeout">
          {object.metadata.annotations?.["fluxcd.controlplane.io/reconcileTimeout"] ?? "5m (default)"}
        </DrawerItem>
        <DrawerItem name="Last Handled Reconcile At" hidden={!object.status?.lastHandledReconcileAt}>
          <DurationAbsoluteTimestamp timestamp={object.status?.lastHandledReconcileAt} />
        </DrawerItem>
        <DrawerItem name="Last Applied Revision" hidden={!object.status?.lastAppliedRevision}>
          <CopyableValue value={object.status?.lastAppliedRevision} />
        </DrawerItem>
        <DrawerItem name="Replace Immutable Fields">
          <BadgeBoolean
            value={(object.metadata.annotations?.["fluxcd.controlplane.io/force"] ?? "disabled") === "enabled"}
          />
        </DrawerItem>
        <DrawerItem name="Wait">
          <BadgeBoolean value={object.spec.wait ?? false} />
        </DrawerItem>
        <DrawerItem name="Input Strategy">{object.spec.inputStrategy?.name ?? "Flatten (default)"}</DrawerItem>
        <DrawerItem name="Include Empty Providers" hidden={object.spec.inputStrategy?.name !== "Permute"}>
          <BadgeBoolean value={object.spec.inputStrategy?.includeEmptyProviders ?? false} />
        </DrawerItem>
        <DrawerItemLabels
          name="Common Labels"
          labels={object.spec.commonMetadata?.labels ?? {}}
          hidden={!object.spec.commonMetadata?.labels}
        />
        <DrawerItemLabels
          name="Common Annotations"
          labels={object.spec.commonMetadata?.annotations ?? {}}
          hidden={!object.spec.commonMetadata?.annotations}
        />
        <DrawerItem name="Service Account" hidden={!object.spec?.serviceAccountName}>
          <LinkToServiceAccount name={object.spec?.serviceAccountName} namespace={namespace} />
        </DrawerItem>

        {object.spec.dependsOn && (
          <div>
            <DrawerTitle>Depends On</DrawerTitle>
            {object.spec.dependsOn.map((dependency) => {
              return (
                <div className="dependency" key={dependency.name + (dependency.namespace ?? "")}>
                  <div className={styles.title}>
                    <Icon small material="list" />
                  </div>
                  <DrawerItem name="API Version" hidden={!dependency.apiVersion}>
                    {dependency.apiVersion}
                  </DrawerItem>
                  <DrawerItem name="Kind" hidden={!dependency.kind}>
                    {dependency.kind}
                  </DrawerItem>
                  <DrawerItem name="Name">
                    <LinkToObject objectRef={dependency} object={object} />
                  </DrawerItem>
                  <DrawerItem name="Namespace" hidden={!dependency.namespace}>
                    <LinkToNamespace namespace={dependency.namespace ?? namespace} />
                  </DrawerItem>
                  <DrawerItem name="Ready">
                    <BadgeBoolean value={dependency.ready ?? false} />
                  </DrawerItem>
                  <DrawerItem name="Ready Expression" hidden={!dependency.readyExpr}>
                    <YamlDump data={dependency.readyExpr} />
                  </DrawerItem>
                </div>
              );
            })}
          </div>
        )}

        {object.spec?.inputsFrom && object.spec.inputsFrom.length > 0 && (
          <div>
            <DrawerTitle>Inputs From</DrawerTitle>
            {object.spec.inputsFrom.map((inputsFrom) => (
              <div key={Renderer.Util.createReactKey(inputsFrom)}>
                <div className={styles.title}>
                  <Icon small material="list" />
                </div>
                <DrawerItem name="API Version" hidden={!inputsFrom.apiVersion}>
                  {inputsFrom.apiVersion}
                </DrawerItem>
                <DrawerItem name="Kind" hidden={!inputsFrom.kind}>
                  {inputsFrom.kind}
                </DrawerItem>
                <DrawerItem name="Name" hidden={!inputsFrom.name}>
                  {inputsFrom.name && (
                    <LinkToObject
                      objectRef={{
                        apiVersion: inputsFrom.apiVersion ?? "fluxcd.controlplane.io/v1",
                        kind: inputsFrom.kind ?? "ResourceSetInputProvider",
                        name: inputsFrom.name,
                        namespace,
                      }}
                      object={object}
                    />
                  )}
                </DrawerItem>
                <DrawerItem name="Selector" hidden={!inputsFrom.selector}>
                  <DrawerItemLabels name="Match Labels" labels={inputsFrom.selector?.matchLabels ?? {}} />
                  <DrawerItem name="Match Expressions" hidden={!inputsFrom.selector?.matchExpressions}>
                    {inputsFrom.selector?.matchExpressions?.map((expr) => (
                      <div key={Renderer.Util.createReactKey(expr)}>
                        <DrawerItem name="Key">{expr.key}</DrawerItem>
                        <DrawerItem name="Operator">{expr.operator}</DrawerItem>
                        <DrawerItem name="Values" hidden={!expr.values || expr.values.length === 0}>
                          {expr.values?.map((value) => (
                            <Badge key={value} label={value} />
                          ))}
                        </DrawerItem>
                      </div>
                    ))}
                  </DrawerItem>
                </DrawerItem>
              </div>
            ))}
          </div>
        )}

        {object.spec?.inputs && object.spec?.inputs.length > 0 && (
          <div className={styles.inputs}>
            <DrawerTitle>Inputs</DrawerTitle>
            {object.spec.inputs.map((input, index) => (
              <div key={Renderer.Util.createReactKey(input)}>
                <div className={styles.title}>
                  <Icon small material="list" />
                  <span>{index + 1}</span>
                </div>
                <DrawerItem name="">
                  <YamlDump data={input} />
                </DrawerItem>
              </div>
            ))}
          </div>
        )}

        {object.spec?.resources && object.spec.resources.length > 0 && (
          <>
            <DrawerTitle>Resources</DrawerTitle>
            {object.spec.resources?.map((resource, index) => (
              <React.Fragment key={Renderer.Util.createReactKey(resource)}>
                <div className={styles.title}>
                  <Icon small material="list" /> {index + 1}
                </div>
                <YamlDump data={resource} />
              </React.Fragment>
            ))}
          </>
        )}

        <DrawerItem name="Resources Template" hidden={!object.spec?.resourcesTemplate}>
          <YamlDump data={object.spec?.resourcesTemplate} />
        </DrawerItem>

        {object.spec?.steps && object.spec.steps.length > 0 && (
          <div>
            <DrawerTitle>Steps</DrawerTitle>
            {object.spec.steps.map((step, index) => (
              <div key={step.name}>
                <div className={styles.title}>
                  <Icon small material="list" /> {index + 1}
                </div>
                <DrawerItem name="Name">{step.name}</DrawerItem>
                <DrawerItem name="Timeout" hidden={!step.timeout}>
                  {step.timeout}
                </DrawerItem>
                {step.resources?.map((resource, resourceIndex) => (
                  <DrawerItem name={`Resource ${resourceIndex + 1}`} key={Renderer.Util.createReactKey(resource)}>
                    <YamlDump data={resource} />
                  </DrawerItem>
                ))}
                <DrawerItem name="Resources Template" hidden={!step.resourcesTemplate}>
                  <YamlDump data={step.resourcesTemplate} />
                </DrawerItem>
              </div>
            ))}
          </div>
        )}

        <DrawerItem name="External Checksum References" hidden={!object.status?.externalChecksumRefs?.length}>
          {object.status?.externalChecksumRefs?.map((ref) => (
            <div key={ref}>
              <ExternalChecksumRef value={ref} />
            </div>
          ))}
        </DrawerItem>

        <StatusInventoryMap object={object} />

        <StatusInventory inventory={object.status?.inventory} object={object} />

        <StatusHistory history={object.status?.history} />
      </>
    );
  },
);
