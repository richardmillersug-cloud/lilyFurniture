import {
  serverTimestamp,
  type FieldValue,
  type WithFieldValue,
} from "firebase/firestore";

export type AuditWriteFields = {
  createdAt: FieldValue;
  updatedAt: FieldValue;
  createdBy: string;
  updatedBy: string;
};

export type AuditUpdateFields = {
  updatedAt: FieldValue;
  updatedBy: string;
};

/** Attach create audit fields using Firebase server timestamps */
export function withCreateAudit<T extends Record<string, unknown>>(
  data: T,
  uid: string,
): WithFieldValue<T & AuditWriteFields> {
  return {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: uid,
    updatedBy: uid,
  } as WithFieldValue<T & AuditWriteFields>;
}

/** Attach update audit fields using Firebase server timestamps */
export function withUpdateAudit<T extends Record<string, unknown>>(
  data: T,
  uid: string,
): WithFieldValue<T & AuditUpdateFields> {
  return {
    ...data,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  } as WithFieldValue<T & AuditUpdateFields>;
}
