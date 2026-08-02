"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RequirePermission } from "@/components/auth/require-auth";
import { useAuth } from "@/components/providers/auth-provider";
import { RoleMultiSelect } from "@/components/users/role-multi-select";
import { BranchSelect } from "@/components/branches/branch-select";
import { ROLE_KEYS, type RoleKey } from "@/lib/auth/permissions";
import {
  Alert,
  Field,
  FormActions,
  FormGrid,
  FormSection,
  PageHeader,
  fieldInputClass,
  bareFormShellClass,
} from "@/components/ui/primitives";
import { userInviteSchema } from "@/lib/validation/user";
import { zodIssuesToFieldErrors } from "@/lib/validation/helpers";
import { inviteUserClient } from "@/lib/auth/invite-client";

export default function NewUserPage() {
  const router = useRouter();
  const { isSuperAdmin } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [rolesError, setRolesError] = useState<string | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<RoleKey[]>(["cashier"]);
  const [branchId, setBranchId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const assignableRoles = ROLE_KEYS.filter(
    (r) => r !== "super_admin" || isSuperAdmin,
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setRolesError(null);

    const form = new FormData(event.currentTarget);
    const raw = {
      displayName: String(form.get("displayName") ?? ""),
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? ""),
      password: String(form.get("password") ?? ""),
    };

    const parsed = userInviteSchema.safeParse(raw);
    let hasError = false;

    if (!parsed.success) {
      setFieldErrors(zodIssuesToFieldErrors(parsed.error.issues));
      hasError = true;
    }

    if (!selectedRoles.length) {
      setRolesError("Select at least one role");
      hasError = true;
    } else if (selectedRoles.includes("super_admin") && !isSuperAdmin) {
      setRolesError("Only Super Admins can assign the Super Admin role");
      hasError = true;
    }

    if (hasError || !parsed.success) {
      setError("Please fix the highlighted fields and try again.");
      return;
    }

    setSubmitting(true);
    const payload = {
      ...parsed.data,
      roles: selectedRoles,
      branchId: branchId || undefined,
    };

    try {
      const { uid } = await inviteUserClient(payload);
      router.replace(`/users/${uid}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create user");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RequirePermission permission="users:write">
      <PageHeader
        title="Create user"
        description="Add a staff login, assign roles and a branch. The account can sign in with the temporary password."
        backHref="/users"
        backLabel="Back to Users"
      />
      <form onSubmit={onSubmit} className={bareFormShellClass}>
        <FormSection
          title="Account"
          description="Login credentials and contact details."
        >
          <FormGrid>
            <Field label="Full name" required error={fieldErrors.displayName}>
              <input
                name="displayName"
                required
                autoComplete="name"
                placeholder="Staff full name"
                className={fieldInputClass(fieldErrors.displayName)}
              />
            </Field>
            <Field label="Email" required error={fieldErrors.email}>
              <input
                name="email"
                type="email"
                required
                autoComplete="off"
                placeholder="name@lillyfurniture.com"
                className={fieldInputClass(fieldErrors.email)}
              />
            </Field>
            <Field label="Phone" error={fieldErrors.phone}>
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                className={fieldInputClass(fieldErrors.phone)}
              />
            </Field>
            <Field
              label="Temporary password"
              hint="At least 8 characters. Share this with the staff member so they can sign in."
              required
              error={fieldErrors.password}
            >
              <input
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                className={fieldInputClass(fieldErrors.password)}
              />
            </Field>
            <Field
              label="Branch"
              hint="Assigned branch for sales and orders (optional)."
            >
              <BranchSelect
                value={branchId}
                onChange={setBranchId}
                emptyLabel="No branch yet"
              />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection
          title="Roles"
          description="Select one or more roles for this account. Permissions are combined from every selected role."
        >
          <RoleMultiSelect
            selected={selectedRoles}
            onChange={setSelectedRoles}
            assignableRoles={assignableRoles}
            error={rolesError}
          />
        </FormSection>

        {error ? <Alert variant="error">{error}</Alert> : null}

        <FormActions
          submitting={submitting}
          submitLabel="Create user"
          submittingLabel="Creating…"
          cancelHref="/users"
        />
      </form>
    </RequirePermission>
  );
}
