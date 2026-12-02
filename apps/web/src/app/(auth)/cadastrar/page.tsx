import type { Metadata } from "next";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = {
  title: "Criar conta",
  description: "Crie sua conta na Aurevo: tarefas, hábitos, dinheiro, treinos e agenda num só lugar.",
  alternates: { canonical: "/cadastrar" },
};

export default function SignUpPage() {
  return <SignUpForm />;
}
