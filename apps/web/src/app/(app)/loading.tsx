import { ScreenSkeleton } from "@/components/skeleton";

/**
 * Aparece enquanto uma tela renderizada no servidor chega (Dinheiro, Espaços, Perfil...). Com ele o
 * Next também deixa o menu pré-carregar essas rotas até este ponto, e a troca de tela responde na hora.
 */
export default function Loading() {
  return <ScreenSkeleton />;
}
