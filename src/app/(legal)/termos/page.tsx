import type { Metadata } from "next";
import Link from "next/link";

import { Dado, Documento, LinkExterno, Lista, Secao } from "@/modules/legal/documento";

export const metadata: Metadata = {
  title: "Termos de uso",
  description: "Regras de uso do Sincro, gestão de agenda, pacientes e finanças para psicólogas.",
  robots: { index: true, follow: true },
};

const INDICE = [
  { id: "aceite", titulo: "Aceite destes termos" },
  { id: "quem-pode", titulo: "Quem pode usar" },
  { id: "o-que-e", titulo: "O que o Sincro é e o que não é" },
  { id: "conta", titulo: "Sua conta" },
  { id: "dados-pacientes", titulo: "Dados dos pacientes: papéis e deveres" },
  { id: "uso", titulo: "Uso permitido" },
  { id: "integracoes", titulo: "Integrações com outros serviços" },
  { id: "preco", titulo: "Preço" },
  { id: "disponibilidade", titulo: "Disponibilidade e cópias de segurança" },
  { id: "propriedade", titulo: "Seus dados e nossa propriedade intelectual" },
  { id: "responsabilidade", titulo: "Limites de responsabilidade" },
  { id: "encerramento", titulo: "Encerramento da conta" },
  { id: "mudancas", titulo: "Mudanças nos termos" },
  { id: "lei", titulo: "Lei aplicável e foro" },
  { id: "contato", titulo: "Contato" },
];

const numero = (id: string) => INDICE.findIndex((s) => s.id === id) + 1;

export default function TermosPage() {
  return (
    <Documento
      titulo="Termos de uso"
      outro={{ href: "/privacidade", label: "Política de privacidade" }}
      indice={INDICE}
      resumo={
        <>
          <p>
            O Sincro é uma ferramenta de gestão para psicólogas: agenda, perfis de pacientes, atendimentos e finanças.
            Você continua dona dos seus dados e responsável pelo seu trabalho clínico; nós cuidamos para que o sistema
            funcione e para que os dados fiquem protegidos.
          </p>
          <p>
            O Sincro <strong>não é prontuário eletrônico</strong>. Os cálculos financeiros são estimativas para ajudar
            você a decidir e não substituem um contador.
          </p>
        </>
      }
    >
      <Secao id="aceite" numero={numero("aceite")} titulo="Aceite destes termos">
        <p>
          Estes termos regem o uso do Sincro, oferecido por <Dado campo="nome" />, inscrito(a) no{" "}
          <Dado campo="documento" /> (“Sincro”, “nós”). Ao criar a conta e marcar a caixa de aceite, você concorda com
          estes termos e com a{" "}
          <Link href="/privacidade" className="font-semibold text-brand underline underline-offset-4">
            política de privacidade
          </Link>
          , que faz parte deles. Guardamos a data e a versão do texto que você aceitou.
        </p>
      </Secao>

      <Secao id="quem-pode" numero={numero("quem-pode")} titulo="Quem pode usar">
        <p>
          O Sincro é para psicólogas e psicólogos maiores de 18 anos, com inscrição ativa em Conselho Regional de
          Psicologia, que o usam para organizar a própria atividade profissional. Ao criar a conta, você declara que
          atende a essas condições.
        </p>
      </Secao>

      <Secao id="o-que-e" numero={numero("o-que-e")} titulo="O que o Sincro é e o que não é">
        <p>
          O Sincro ajuda a organizar a agenda, os perfis de pacientes, os atendimentos, os valores recebidos e a
          precificação da sua hora clínica.
        </p>
        <Lista>
          <li>
            <strong>Não é prontuário eletrônico.</strong> Os campos de anotação são administrativos (por exemplo,
            “prefere ser chamada pelo apelido” ou “paga por transferência”). Não registre no Sincro o conteúdo das
            sessões, hipóteses diagnósticas ou outras informações clínicas. O registro documental exigido pelo Conselho
            Federal de Psicologia continua sendo sua responsabilidade.
          </li>
          <li>
            <strong>Não é assessoria contábil, fiscal ou jurídica.</strong> Resumos, previsões e o simulador de preço
            são estimativas baseadas nos dados que você informou. Confira com seu contador antes de decisões fiscais.
          </li>
        </Lista>
      </Secao>

      <Secao id="conta" numero={numero("conta")} titulo="Sua conta">
        <Lista>
          <li>A conta é pessoal. Não compartilhe sua senha.</li>
          <li>Mantenha seu e-mail atualizado: é por ele que você recupera o acesso e recebe avisos importantes.</li>
          <li>
            Se suspeitar que alguém acessou sua conta, troque a senha e nos avise em <Dado campo="emailContato" />.
          </li>
          <li>Você responde pelo que for feito na sua conta com a sua senha.</li>
        </Lista>
      </Secao>

      <Secao id="dados-pacientes" numero={numero("dados-pacientes")} titulo="Dados dos pacientes: papéis e deveres">
        <p>
          Esta seção funciona como o acordo de tratamento de dados entre você (controladora) e o Sincro (operador),
          exigido pela LGPD.
        </p>
        <p>
          <strong>Você, como controladora, se compromete a:</strong>
        </p>
        <Lista>
          <li>cadastrar apenas dados necessários para organizar seus atendimentos;</li>
          <li>ter uma base legal para tratar os dados de cada paciente e informá-los sobre esse tratamento;</li>
          <li>
            manter o sigilo profissional previsto no Código de Ética Profissional do Psicólogo, inclusive ao escolher o
            que escreve nas anotações e o que envia ao Google Agenda;
          </li>
          <li>obter a autorização dos responsáveis quando atender crianças e adolescentes;</li>
          <li>atender aos pedidos dos seus pacientes sobre os dados deles, com a nossa ajuda quando precisar.</li>
        </Lista>
        <p>
          <strong>Nós, como operador, nos comprometemos a:</strong>
        </p>
        <Lista>
          <li>tratar os dados dos pacientes só para prestar o serviço e conforme as suas instruções;</li>
          <li>manter medidas de segurança técnicas e administrativas adequadas a dados sensíveis de saúde;</li>
          <li>exigir o mesmo cuidado dos fornecedores que usamos, listados na política de privacidade;</li>
          <li>avisar você sem demora indevida sobre incidentes de segurança que envolvam esses dados;</li>
          <li>ajudar você a responder pedidos de pacientes e da ANPD;</li>
          <li>apagar ou devolver os dados quando a conta for encerrada, como descrito abaixo.</li>
        </Lista>
      </Secao>

      <Secao id="uso" numero={numero("uso")} titulo="Uso permitido">
        <p>Não é permitido:</p>
        <Lista>
          <li>usar o Sincro para atividade ilegal ou para tratar dados sem base legal;</li>
          <li>tentar acessar dados de outras contas ou burlar as proteções do sistema;</li>
          <li>sobrecarregar o serviço de propósito ou usar robôs para extrair dados;</li>
          <li>revender ou disponibilizar o Sincro a terceiros sem nossa autorização.</li>
        </Lista>
      </Secao>

      <Secao id="integracoes" numero={numero("integracoes")} titulo="Integrações com outros serviços">
        <p>
          A integração com o Google Agenda é opcional. Ao ativá-la, você também segue os{" "}
          <LinkExterno href="https://policies.google.com/terms">termos do Google</LinkExterno>. O Sincro envia só o
          necessário (título genérico e horário) e é a fonte da verdade: mudanças feitas direto nos eventos da agenda
          “Sincro” no Google podem ser sobrescritas. Você pode desconectar quando quiser.
        </p>
      </Secao>

      <Secao id="preco" numero={numero("preco")} titulo="Preço">
        <p>
          Durante a fase de testes, o Sincro é gratuito. Se passarmos a cobrar, avisaremos com pelo menos 30 dias de
          antecedência, com os valores e as condições, e você poderá exportar seus dados e encerrar a conta antes de
          qualquer cobrança.
        </p>
      </Secao>

      <Secao id="disponibilidade" numero={numero("disponibilidade")} titulo="Disponibilidade e cópias de segurança">
        <p>
          Trabalhamos para que o Sincro funcione o tempo todo, mas podem acontecer interrupções para manutenção ou por
          falhas de fornecedores. O Sincro está em fase de testes, e funções podem mudar. Fazemos cópias de segurança,
          mas recomendamos que você mantenha seus registros obrigatórios também fora do Sincro.
        </p>
      </Secao>

      <Secao id="propriedade" numero={numero("propriedade")} titulo="Seus dados e nossa propriedade intelectual">
        <Lista>
          <li>
            Os dados que você cadastra são seus (e, no caso dos pacientes, deles). Você pode pedir uma cópia em formato
            legível a qualquer momento.
          </li>
          <li>
            O software, a marca, o visual e os textos do Sincro são nossos. Estes termos dão a você o direito de usar o
            Sincro, não de copiá-lo ou revendê-lo.
          </li>
        </Lista>
      </Secao>

      <Secao id="responsabilidade" numero={numero("responsabilidade")} titulo="Limites de responsabilidade">
        <p>
          Respondemos pelos danos que causarmos por descumprir estes termos ou a LGPD, nos limites da lei. Não
          respondemos por decisões clínicas, fiscais ou financeiras tomadas com base nas informações do sistema, por
          dados cadastrados de forma incorreta, nem por falhas de serviços de terceiros que você escolheu conectar. Nada
          nestes termos limita direitos que a lei garante e que não podem ser afastados por contrato.
        </p>
      </Secao>

      <Secao id="encerramento" numero={numero("encerramento")} titulo="Encerramento da conta">
        <Lista>
          <li>
            Você pode encerrar a conta quando quiser, pedindo em <Dado campo="emailContato" />. Antes, pode pedir a
            exportação dos seus dados.
          </li>
          <li>
            Podemos suspender ou encerrar uma conta que viole estes termos ou a lei, avisando você sempre que possível,
            e com prazo de 30 dias para exportar os dados, salvo ordem legal em contrário.
          </li>
          <li>
            Encerrada a conta, os dados são apagados em até 30 dias, e as cópias de segurança em até 90 dias, exceto o
            que a lei nos obrigue a guardar.
          </li>
        </Lista>
      </Secao>

      <Secao id="mudancas" numero={numero("mudancas")} titulo="Mudanças nos termos">
        <p>
          Podemos atualizar estes termos. Mudanças relevantes serão avisadas por e-mail ou dentro do app com
          antecedência. Se você não concordar, pode encerrar a conta antes de a mudança valer.
        </p>
      </Secao>

      <Secao id="lei" numero={numero("lei")} titulo="Lei aplicável e foro">
        <p>
          Estes termos seguem as leis do Brasil. Fica eleito o foro do seu domicílio para resolver qualquer questão
          sobre eles. Antes de recorrer à Justiça, escreva para nós: a maioria dos problemas se resolve numa conversa.
        </p>
      </Secao>

      <Secao id="contato" numero={numero("contato")} titulo="Contato">
        <Lista>
          <li>
            Suporte e dúvidas: <Dado campo="emailContato" />.
          </li>
          <li>
            Privacidade e dados pessoais: <Dado campo="encarregadoEmail" />.
          </li>
          <li>
            Endereço: <Dado campo="endereco" />.
          </li>
        </Lista>
      </Secao>
    </Documento>
  );
}
