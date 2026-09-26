"use client";

import {
  FormEvent,
  useState,
  useTransition,
} from "react";

import { useRouter } from "next/navigation";

import { createVendor } from "./actions";

const emptyForm = {
  name: "",
  category: "",
  contactPerson: "",
  contactPhone: "",
  contactEmail: "",
  gstin: "",
 
};

export default function AddVendorDialog() {
  const router = useRouter();

  const [open, setOpen] =
    useState(false);

  const [form, setForm] =
    useState(emptyForm);

  const [error, setError] =
    useState("");

  const [
    isPending,
    startTransition,
  ] = useTransition();

  function closeDialog() {
    if (isPending) {
      return;
    }

    setOpen(false);
    setError("");
    setForm(emptyForm);
  }

  function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");

    if (!form.name.trim()) {
      setError(
        "Vendor name is required"
      );
      return;
    }

    if (!form.category.trim()) {
      setError(
        "Category is required"
      );
      return;
    }

    if (
      !form.contactPerson.trim()
    ) {
      setError(
        "Contact person is required"
      );
      return;
    }
    if (form.contactPhone.length !== 10) {
  setError("Phone number must be exactly 10 digits");
  return;
}

    startTransition(async () => {
  const result = await createVendor({
    name: form.name,
    category: form.category,
    contactPerson: form.contactPerson,
    contactPhone: form.contactPhone,
    contactEmail: form.contactEmail,
    gstin: form.gstin,
  });

  if (!result.success) {
    if (result.error === "Not authenticated") {
      router.push("/login");
      return;
    }

    setError(
      result.error ||
        "Unable to create vendor"
    );

    return;
  }

  setForm(emptyForm);
  setOpen(false);
  router.refresh();
});

}
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
        className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        + Add Vendor
      </button>

      {open && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border bg-background shadow-2xl">

            {/* HEADER */}

            <div className="flex items-start justify-between border-b px-6 py-5">

              <div>
                <h2 className="text-xl font-semibold">
                  Add Vendor
                </h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  Add a new vendor to your organization
                </p>
              </div>

              <button
                type="button"
                onClick={
                  closeDialog
                }
                disabled={
                  isPending
                }
                className="rounded-md px-3 py-2 text-lg hover:bg-muted disabled:opacity-50"
              >
                ✕
              </button>

            </div>

            {/* FORM */}

            <form
              onSubmit={
                handleSubmit
              }
              className="space-y-5 p-6"
            >

              <Field label="Vendor Name *">
                <input
                  required
                  value={
                    form.name
                  }
                  onChange={(
                    event
                  ) =>
                    setForm(
                      (
                        previous
                      ) => ({
                        ...previous,
                        name:
                          event
                            .target
                            .value,
                      })
                    )
                  }
                  placeholder="Vendor name"
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
              </Field>

              <Field label="Category *">
                <input
                  required
                  value={
                    form.category
                  }
                  onChange={(
                    event
                  ) =>
                    setForm(
                      (
                        previous
                      ) => ({
                        ...previous,
                        category:
                          event
                            .target
                            .value,
                      })
                    )
                  }
                  placeholder="Example: Steel Supplier"
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
              </Field>

              <div className="grid gap-4 md:grid-cols-2">

                <Field label="Contact Person *">
                  <input
                    required
                    value={
                      form.contactPerson
                    }
                    onChange={(
                      event
                    ) =>
                      setForm(
                        (
                          previous
                        ) => ({
                          ...previous,
                          contactPerson:
                            event
                              .target
                              .value,
                        })
                      )
                    }
                    placeholder="Contact person"
                    className="h-10 w-full rounded-md border bg-background px-3"
                  />
                </Field>

             <Field label="Phone *">
  <input
    type="tel"
    inputMode="numeric"
    maxLength={10}
    required
    value={form.contactPhone}
    onChange={(event) =>
      setForm((previous) => ({
        ...previous,
        contactPhone: event.target.value
          .replace(/\D/g, "")
          .slice(0, 10),
      }))
    }
    placeholder="9876543210"
    className="h-10 w-full rounded-md border bg-background px-3"
  />
</Field>
    

              </div>

              <Field label="Email">
                <input
                  type="email"
                  value={
                    form.contactEmail
                  }
                  onChange={(
                    event
                  ) =>
                    setForm(
                      (
                        previous
                      ) => ({
                        ...previous,
                        contactEmail:
                          event
                            .target
                            .value,
                      })
                    )
                  }
                  placeholder="vendor@example.com"
                  className="h-10 w-full rounded-md border bg-background px-3"
                />
              </Field>

              <div className="grid gap-4 md:grid-cols-2">

                <Field label="GSTIN">
                  <input
                    value={
                      form.gstin
                    }
                    onChange={(
                      event
                    ) =>
                      setForm(
                        (
                          previous
                        ) => ({
                          ...previous,
                          gstin:
                            event
                              .target
                              .value
                              .toUpperCase(),
                        })
                      )
                    }
                    placeholder="GSTIN"
                    className="h-10 w-full rounded-md border bg-background px-3 uppercase"
                  />
                </Field>

                
                     

              </div>

              
                
                         

              {error && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-3 border-t pt-5">

                <button
                  type="button"
                  onClick={
                    closeDialog
                  }
                  disabled={
                    isPending
                  }
                  className="h-10 rounded-md border px-4 hover:bg-muted disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    isPending
                  }
                  className="h-10 rounded-md bg-primary px-5 font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {isPending
                    ? "Adding..."
                    : "Add Vendor"}
                </button>

              </div>

            </form>

          </div>
        </div>
      )}
    </>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium">
        {label}
      </label>

      {children}
    </div>
  );

}