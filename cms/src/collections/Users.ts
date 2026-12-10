import type { CollectionConfig, PayloadRequest } from "payload";

const isAdmin = ({ req }: { req: PayloadRequest }) => req.user?.role === "admin";

export const Users: CollectionConfig = {
  slug: "users",
  admin: {
    useAsTitle: "email",
    defaultColumns: ["email", "name", "role"],
  },
  auth: true,
  access: {
    // Benutzerverwaltung nur für Admins; alle dürfen ihr eigenes Profil bearbeiten.
    create: isAdmin,
    delete: isAdmin,
    update: ({ req }) =>
      isAdmin({ req }) || (req.user ? { id: { equals: req.user.id } } : false),
  },
  hooks: {
    beforeChange: [
      // Der allererste Benutzer wird Admin, sonst könnte niemand Rollen vergeben.
      async ({ data, operation, req }) => {
        if (operation !== "create") return data;
        const { totalDocs } = await req.payload.find({
          collection: "users",
          limit: 1,
          depth: 0,
          req,
        });
        return totalDocs === 0 ? { ...data, role: "admin" } : data;
      },
    ],
  },
  fields: [
    { name: "name", type: "text" },
    {
      name: "role",
      type: "select",
      required: true,
      defaultValue: "editor",
      // Rollen vergibt nur ein Admin, niemand kann sich selbst hochstufen.
      access: { update: isAdmin },
      options: [
        { label: "Admin", value: "admin" },
        { label: "Editor", value: "editor" },
      ],
    },
  ],
};
