/** Recriado a cada troca de tela: é o que faz a entrada animada rodar de novo. */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
