import { Schema, Query } from "mongoose";

type SoftDeleteDocument = {
  deletedAt?: Date | null;
  save: () => Promise<unknown>;
};

export function softDeletePlugin(schema: Schema): void {
  schema.add({
    deletedAt: { type: Date, default: null },
  });

  function excludeDeleted(this: Query<unknown, unknown>): void {
    const filter = this.getFilter() as Record<string, unknown>;
    if (filter.deletedAt === undefined && filter.includeDeleted !== true) {
      this.where({ deletedAt: null });
    }
    if ("includeDeleted" in filter) {
      delete filter.includeDeleted;
    }
  }

  schema.pre("find", excludeDeleted);
  schema.pre("findOne", excludeDeleted);
  schema.pre("findOneAndUpdate", excludeDeleted);
  schema.pre("countDocuments", excludeDeleted);

  schema.methods.softDelete = function softDelete(this: SoftDeleteDocument) {
    this.deletedAt = new Date();
    return this.save();
  };
}
