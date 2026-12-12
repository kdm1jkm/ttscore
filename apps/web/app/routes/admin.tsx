import { AdminPage } from "../features/admin/admin-page";

export const meta = () => [
  { title: "관리 · TTScore" },
  { name: "robots", content: "noindex,nofollow" },
];

export default function Admin() {
  return <AdminPage />;
}
