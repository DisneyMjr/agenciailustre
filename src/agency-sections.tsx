import { ArrowUpRight, Plus } from "lucide-react";

export const whatsapp =
  "https://wa.me/5537999129477?text=Ol%C3%A1!%20Quero%20conversar%20sobre%20um%20projeto%20com%20a%20Ilustre.";

export function AgencyAbout() {
  return (
    <section className="il-about il-container" id="sobre" aria-labelledby="il-about-title">
      <p className="il-kicker">A agência</p>
      <div className="il-about-layout">
        <h2 id="il-about-title" data-il-reveal>Estratégia criativa para marcas que querem <em>ir além.</em></h2>
        <div className="il-about-copy">
          <p>Somos uma agência de marketing e publicidade de Nova Serrana. Unimos planejamento, criação e mídia para empresas do Centro-Oeste de Minas que precisam organizar seu marketing e aparecer com consistência.</p>
          <a href="#contato" className="il-text-link">Converse com a Ilustre <ArrowUpRight size={18} aria-hidden="true" /></a>
        </div>
      </div>
    </section>
  );
}

const services = [
  { id: "gestao-de-marketing", title: "Gestão de marketing", text: "Diagnóstico, planejamento e acompanhamento para dar direção ao marketing da empresa. Organizamos prioridades, canais, calendário e indicadores." },
  { id: "publicidade", title: "Publicidade e campanhas", text: "Da ideia à veiculação, criamos campanhas para lançamentos, ações comerciais e presença institucional, com peças que funcionam juntas dentro e fora do digital." },
  { id: "branding", title: "Branding e design", text: "Posicionamento, identidade visual e materiais de comunicação que ajudam as pessoas a reconhecer sua marca em cada ponto de contato." },
  { id: "trafego-pago", title: "Gestão de tráfego pago", text: "Planejamos, configuramos e acompanhamos campanhas de mídia paga. Criativos, públicos e orçamento são revisados a partir do que os dados mostram." },
  { id: "redes-sociais", title: "Gestão de redes sociais", text: "Cuidamos da linha editorial, do calendário e da produção de conteúdo para manter a presença da marca alinhada ao que a empresa quer comunicar." },
  { id: "audiovisual", title: "Produção audiovisual", text: "Roteiro, fotografia, captação e edição para vídeos institucionais, materiais de campanha e conteúdo que apresenta seu negócio com clareza." },
];

export function AgencyServices() {
  return (
    <section className="il-services" id="servicos" aria-labelledby="il-services-title">
      <div className="il-container il-services-layout">
        <div className="il-services-intro">
          <p className="il-kicker">Serviços</p>
          <h2 id="il-services-title" data-il-reveal>O que a Ilustre <em>faz.</em></h2>
          <p>Da estratégia à publicação, cada frente resolve uma parte do mesmo trabalho.</p>
          <p><a href="/servicos/marketing-industria-calcados.html">Marketing para indústrias de calçados</a><br /><a href="/servicos/marketing-comercio-local.html">Marketing para comércio local</a></p>
        </div>
        <div className="il-service-grid">
          {services.map((item) => (
            <details className="il-service-card" id={item.id} key={item.id}>
              <summary>
                <h3>{item.title}</h3>
                <Plus size={20} aria-hidden="true" />
              </summary>
              <div className="il-service-detail">
                <p>{item.text}</p>
                <a className="il-text-link" href={`/servicos/${item.id}.html`}>Conhecer serviço <ArrowUpRight size={16} aria-hidden="true" /></a>
                <a className="il-text-link" href="#contato">Pedir orçamento <ArrowUpRight size={16} aria-hidden="true" /></a>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

const steps = [
  { title: "Entender", text: "Ouvimos sua equipe e analisamos a marca, o público e o momento do negócio." },
  { title: "Planejar", text: "Definimos prioridades, mensagens, canais e o que acompanhar em cada fase." },
  { title: "Criar", text: "Produzimos as peças e acompanhamos as aprovações junto com você." },
  { title: "Acompanhar", text: "Revisamos os indicadores e ajustamos a estratégia com base no que aconteceu." },
];

export function AgencyProcess() {
  return (
    <section className="il-process il-container" id="processo" aria-labelledby="il-process-title">
      <div className="il-section-title">
        <div>
          <p className="il-kicker">Metodologia</p>
          <h2 id="il-process-title" data-il-reveal>Como a gente <em>trabalha.</em></h2>
        </div>
        <p>Você acompanha o projeto da primeira conversa à entrega.</p>
      </div>
      <ol className="il-process-grid">
        {steps.map((step, index) => (
          <li key={step.title}>
            <span aria-hidden="true">0{index + 1}</span>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
