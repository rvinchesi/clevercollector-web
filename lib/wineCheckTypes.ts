export type WineCheckVerdict = "buy" | "skip" | "maybe";

export type WineCheckDossierSummary = {
  styleLine: string | null;
  oneLiner: string | null;
};

export type WineCheckResponsePublic = {
  id: string;
  responderName: string;
  verdict: WineCheckVerdict;
  note: string | null;
};

export type WineCheckBottlePublic = {
  id: string;
  position: number;
  producer: string;
  wineName: string;
  vintage: number | null;
  labelImageUrl: string | null;
  dossier: WineCheckDossierSummary | null;
  responses: WineCheckResponsePublic[];
};

export type WineCheckSessionPublic = {
  id: string;
  title: string | null;
  expiresAt: string;
  ownerFirstName: string;
  bottles: WineCheckBottlePublic[];
};