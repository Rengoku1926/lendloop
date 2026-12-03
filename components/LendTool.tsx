"use client";

import { useMutation } from "convex/react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import { ToolForm } from "./ToolForm";
import { Modal } from "./ui/Modal";
import { useToast } from "./ui/Toast";

const LendToolContext = createContext<() => void>(() => {});

/** Opens the "Lend a tool" dialog over whatever page you are on. */
export const useLendTool = () => useContext(LendToolContext);

/** One shared "Lend a tool" dialog for the signed-in app, so no button has to navigate to open it. */
export function LendToolProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const create = useMutation(api.tools.create);
  const toast = useToast();
  const show = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);

  return (
    <LendToolContext.Provider value={show}>
      {children}
      <Modal
        open={open}
        onClose={close}
        wide
        title="Lend a tool"
        subtitle="Neighbours see the name, category, condition and description — never your email."
      >
        {open && (
          <ToolForm
            submitLabel="List tool"
            onCancel={close}
            onSubmit={async (input) => {
              await create(input);
              setOpen(false);
              // Convex queries are live, so My listings and the catalogue update without navigating.
              toast.success(`${input.name} is on the board`);
            }}
          />
        )}
      </Modal>
    </LendToolContext.Provider>
  );
}

/** A button that opens the shared dialog. */
export function LendToolButton({ className, children }: { className: string; children: ReactNode }) {
  const open = useLendTool();
  return (
    <button type="button" className={className} onClick={open}>
      {children}
    </button>
  );
}
