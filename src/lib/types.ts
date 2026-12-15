export type UserStatus = "invited" | "active" | "inactive" | "pending";

export type PlatformUser = {
  id: string;
  email: string;
  full_name: string;
  nik_hash: string | null;
  nik_last4: string | null;
  auth_user_id: string | null;
  is_platform_admin: boolean;
  status: UserStatus;
  invited_at: string;
  activated_at: string | null;
  last_login_at: string | null;
  deactivated_at: string | null;
  requested_at?: string | null;
};

export type App = {
  slug: string;
  name: string;
  launch_url: string;
  launch_mode: "token" | "link";
  icon: "sla" | "productivity" | "ors" | "qa";
  ready: boolean;
  separate_identity: boolean;
  sort_order: number;
  enabled: boolean;
  /** Roles the app reads from the platform; empty = the app manages roles itself. */
  roles?: { value: string; label: string }[];
  scope_label?: string | null;
  scope_source?: string | null;
};

export type OrsAccount = {
  ors_user_id: string;
  username: string;
  full_name: string;
  email: string | null;
  nik_hash: string | null;
  nik_last4: string | null;
  role_label: string | null;
  location: string | null;
  is_active: boolean;
};
