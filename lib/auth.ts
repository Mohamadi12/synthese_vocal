import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import prisma from "./prisma";

import { Polar } from "@polar-sh/sdk";

import { checkout, polar, portal, webhooks } from "@polar-sh/better-auth";
import { env } from "../env";

const polarClient = new Polar({
  accessToken: env.POLAR_ACCESS_TOKEN,
  server: "sandbox",
});

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
  },
  experimental: { joins: true },
  plugins: [
    polar({
      client: polarClient,
      createCustomerOnSignUp: true,
      use: [
        checkout({
          products: [
            {
              productId: "79829be7-76af-458e-b50b-a3ee7e2e0a7c",
              slug: "small",
            },
            {
              productId: "1986c525-6ec4-45bf-aa58-6750e3218727",
              slug: "medium",
            },
            {
              productId: "787cd5cb-abdf-4e52-ab95-fa0b5b287a56",
              slug: "large",
            },
          ],
          successUrl: "/dashboard",
          authenticatedUsersOnly: true,
        }),
        portal(),
        webhooks({
          secret: env.POLAR_WEBHOOK_SECRET,
          onOrderPaid: async (order) => {
            const externalCustomerId = order.data.customer.externalId;

            if (!externalCustomerId) {
              console.error("No external customer ID found.");
              throw new Error("No external customer id found.");
            }

            const productId = order.data.productId;

            let creditsToAdd = 0;

            switch (productId) {
              case "79829be7-76af-458e-b50b-a3ee7e2e0a7c":
                creditsToAdd = 50;
                break;
              case "1986c525-6ec4-45bf-aa58-6750e3218727":
                creditsToAdd = 200;
                break;
              case "787cd5cb-abdf-4e52-ab95-fa0b5b287a56":
                creditsToAdd = 400;
                break;
            }

            await prisma.user.update({
              where: { id: externalCustomerId },
              data: {
                credits: {
                  increment: creditsToAdd,
                },
              },
            });
          },
        }),
      ],
    }),
  ],
});
