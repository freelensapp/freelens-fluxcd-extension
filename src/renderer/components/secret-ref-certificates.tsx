import { Renderer } from "@freelensapp/extensions";
import { useEffect, useState } from "react";
import { getSourceData } from "../utils";

type LocalObjectReference = Renderer.K8sApi.LocalObjectReference;

const {
  Component: { SecretCertificates },
  K8sApi: { secretsApi },
} = Renderer;

export interface SecretRefCertificatesProps {
  /** The reference to a Secret with certificates, such as `spec.certSecretRef`. */
  secretRef?: LocalObjectReference;
  namespace?: string;
}

const CertificatesOfSecret = ({ name, namespace }: { name: string; namespace?: string }) => {
  const [data, setData] = useState<Partial<Record<string, string>>>();

  useEffect(() => {
    let mounted = true;
    void getSourceData(secretsApi, name, namespace).then((data) => {
      if (mounted) setData(data);
    });
    return () => {
      mounted = false;
    };
  }, [name, namespace]);

  return data ? <SecretCertificates data={data} /> : null;
};

/**
 * The certificates of the Secret that a Flux object refers to, as the host shows them in the details of a Secret, or
 * nothing when the Secret is missing, may not be read or has none. They come with a title of their own, "Certificates",
 * so an item placed after them reads as one of them: this goes at the end of a section, not next to the link.
 */
export const SecretRefCertificates: React.FC<SecretRefCertificatesProps> = ({ secretRef, namespace }) =>
  // The key drops the certificates of the previous Secret as soon as the panel shows an object with another one.
  secretRef?.name ? (
    <CertificatesOfSecret key={`${namespace}/${secretRef.name}`} name={secretRef.name} namespace={namespace} />
  ) : null;
