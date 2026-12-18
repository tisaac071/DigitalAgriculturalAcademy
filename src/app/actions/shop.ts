"use server";

import {
  Prisma,
  Role,
  ShopListingStatus,
  ShopOrderStatus,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { shopOrderSchema, shopProductSchema } from "@/lib/validation";

class ShopProductUnavailableError extends Error {}

function parseShopProduct(formData: FormData) {
  return shopProductSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    category: formData.get("category"),
    priceCents: formData.get("priceCents"),
    currency: formData.get("currency") ?? "UGX",
    imageUrl: formData.get("imageUrl") ?? "",
    sellerLocation: formData.get("sellerLocation"),
  });
}

export async function submitShopListing(formData: FormData) {
  const instructor = await requireRole(Role.INSTRUCTOR);
  const parsed = parseShopProduct(formData);
  if (!parsed.success) redirect("/instructor/shop?error=invalid");

  const product = await db.$transaction(async (transaction) => {
    const created = await transaction.shopProduct.create({
      data: {
        ...parsed.data,
        imageUrl: parsed.data.imageUrl || null,
        sellerId: instructor.id,
        status: ShopListingStatus.PENDING,
      },
    });
    await transaction.auditLog.create({
      data: {
        actorId: instructor.id,
        action: "SHOP_LISTING_SUBMITTED",
        targetType: "ShopProduct",
        targetId: created.id,
        details: { title: created.title },
      },
    });
    return created;
  });

  revalidatePath("/instructor/shop");
  revalidatePath("/shop");
  revalidatePath("/admin/shop");
  redirect(`/instructor/shop?submitted=${product.id}`);
}

export async function createShopProduct(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const parsed = parseShopProduct(formData);
  if (!parsed.success) redirect("/admin/shop?error=invalid");

  const product = await db.$transaction(async (transaction) => {
    const created = await transaction.shopProduct.create({
      data: {
        ...parsed.data,
        imageUrl: parsed.data.imageUrl || null,
        status: ShopListingStatus.APPROVED,
        reviewedAt: new Date(),
        reviewedById: admin.id,
      },
    });
    await transaction.auditLog.create({
      data: {
        actorId: admin.id,
        action: "SHOP_PRODUCT_CREATED",
        targetType: "ShopProduct",
        targetId: created.id,
        details: { title: created.title },
      },
    });
    return created;
  });

  revalidatePath("/admin/shop");
  revalidatePath("/shop");
  redirect(`/admin/shop?saved=${product.id}`);
}

export async function updateShopProduct(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const productId = String(formData.get("productId") ?? "");
  const parsed = parseShopProduct(formData);
  if (!productId || !parsed.success) redirect("/admin/shop?error=invalid");

  const product = await db.$transaction(async (transaction) => {
    const updated = await transaction.shopProduct.update({
      where: { id: productId },
      data: {
        ...parsed.data,
        imageUrl: parsed.data.imageUrl || null,
      },
    });
    await transaction.auditLog.create({
      data: {
        actorId: admin.id,
        action: "SHOP_PRODUCT_UPDATED",
        targetType: "ShopProduct",
        targetId: productId,
        details: { title: updated.title },
      },
    });
    return updated;
  });

  revalidatePath("/admin/shop");
  revalidatePath("/shop");
  redirect(`/admin/shop?saved=${product.id}`);
}

export async function reviewShopProduct(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const productId = String(formData.get("productId") ?? "");
  const statusValue = String(formData.get("status") ?? "");
  const status = Object.values(ShopListingStatus).find(
    (candidate) =>
      candidate !== ShopListingStatus.PENDING && candidate === statusValue,
  );
  if (!productId || !status) {
    redirect("/admin/shop?error=invalid");
  }

  await db.$transaction(async (transaction) => {
    const product = await transaction.shopProduct.update({
      where: { id: productId },
      data: { status, reviewedAt: new Date(), reviewedById: admin.id },
      select: { title: true },
    });
    await transaction.auditLog.create({
      data: {
        actorId: admin.id,
        action: `SHOP_LISTING_${status}`,
        targetType: "ShopProduct",
        targetId: productId,
        details: { title: product.title },
      },
    });
  });

  revalidatePath("/admin/shop");
  revalidatePath("/shop");
  revalidatePath("/instructor/shop");
  redirect("/admin/shop?reviewed=1");
}

export async function placeShopOrder(formData: FormData) {
  const customer = await requireUser();
  const parsed = shopOrderSchema.safeParse({
    productId: formData.get("productId"),
    quantity: formData.get("quantity"),
    phone: formData.get("phone"),
    deliveryLocation: formData.get("deliveryLocation"),
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) redirect("/shop?error=invalid");

  try {
    await db.$transaction(
      async (transaction) => {
        const product = await transaction.shopProduct.findFirst({
          where: {
            id: parsed.data.productId,
            status: ShopListingStatus.APPROVED,
          },
          select: {
            id: true,
            title: true,
            sellerLocation: true,
            priceCents: true,
            currency: true,
          },
        });
        if (!product) throw new ShopProductUnavailableError();

        const totalCents = product.priceCents * parsed.data.quantity;
        if (!Number.isSafeInteger(totalCents) || totalCents > 2_000_000_000) {
          throw new ShopProductUnavailableError();
        }

        await transaction.shopOrder.create({
          data: {
            customerId: customer.id,
            phone: parsed.data.phone,
            deliveryLocation: parsed.data.deliveryLocation,
            notes: parsed.data.notes || null,
            totalCents,
            currency: product.currency,
            items: {
              create: {
                productId: product.id,
                productTitle: product.title,
                sellerLocation: product.sellerLocation,
                quantity: parsed.data.quantity,
                unitPriceCents: product.priceCents,
              },
            },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof ShopProductUnavailableError) {
      redirect("/shop?error=unavailable");
    }
    throw error;
  }

  revalidatePath("/shop/orders");
  revalidatePath("/admin/shop/orders");
  redirect("/shop/orders?placed=1");
}

export async function updateShopOrderStatus(formData: FormData) {
  const admin = await requireRole(Role.ADMIN);
  const orderId = String(formData.get("orderId") ?? "");
  const statusValue = String(formData.get("status") ?? "");
  if (
    !orderId ||
    !Object.values(ShopOrderStatus).includes(statusValue as ShopOrderStatus)
  ) {
    redirect("/admin/shop/orders?error=invalid");
  }
  const status = statusValue as ShopOrderStatus;

  await db.$transaction(async (transaction) => {
    await transaction.shopOrder.update({
      where: { id: orderId },
      data: { status },
    });
    await transaction.auditLog.create({
      data: {
        actorId: admin.id,
        action: "SHOP_ORDER_STATUS_CHANGED",
        targetType: "ShopOrder",
        targetId: orderId,
        details: { status },
      },
    });
  });

  revalidatePath("/admin/shop/orders");
  revalidatePath("/shop/orders");
  redirect("/admin/shop/orders?updated=1");
}
