export type ActionState = {
  ok?: boolean;
  /** Translation key under `errors.*` */
  error?: string;
  /** Translation keys per field */
  fieldErrors?: Record<string, string>;
};
