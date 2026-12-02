import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Create an account", description: "Create an account to manage your Ember & Oak reservations and orders." };

export default function AuthLayout({ children }: { children: ReactNode }) { return children; }
