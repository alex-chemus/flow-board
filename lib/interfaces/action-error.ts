export interface ActionError<Reason extends string = string> {
  error: string;
  reason: Reason;
}
