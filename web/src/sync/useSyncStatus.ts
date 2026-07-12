import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/db/schema";

export function useSyncStatus() {
  const [online, setOnline] = useState(navigator.onLine);
  const pending =
    useLiveQuery(() => db.operations.where("status").equals("pending").count(), [], 0) ?? 0;

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  return { online, pending };
}
