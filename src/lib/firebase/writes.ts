"use client";

import { collection, addDoc, setDoc, doc, updateDoc, deleteDoc } from "firebase/firestore";
import { getClientAuth, getClientDb } from "@/lib/firebase/client";
import { withCreateAudit, withUpdateAudit } from "@/lib/firebase/timestamps";

export async function createDocument(
  collectionName: string,
  data: Record<string, unknown>,
  customId?: string,
) {
  const uid = getClientAuth().currentUser?.uid;
  if (!uid) throw new Error("Not signed in");

  const payload = withCreateAudit(data, uid);
  const db = getClientDb();

  if (customId) {
    await setDoc(doc(db, collectionName, customId), payload);
    return customId;
  }

  const ref = await addDoc(collection(db, collectionName), payload);
  return ref.id;
}

export async function updateDocument(
  collectionName: string,
  id: string,
  data: Record<string, unknown>,
) {
  const uid = getClientAuth().currentUser?.uid;
  if (!uid) throw new Error("Not signed in");

  await updateDoc(
    doc(getClientDb(), collectionName, id),
    withUpdateAudit(data, uid),
  );
}

export async function deleteDocument(collectionName: string, id: string) {
  const uid = getClientAuth().currentUser?.uid;
  if (!uid) throw new Error("Not signed in");

  await deleteDoc(doc(getClientDb(), collectionName, id));
}
