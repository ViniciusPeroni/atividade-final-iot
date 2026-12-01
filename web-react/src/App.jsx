import { useEffect, useRef, useState } from "react";
import api from "./api/adafruitApi";
import "./App.css";

function App() {
  const [estadoLed, setEstadoLed] = useState(null);
  const [luminosidade, setLuminosidade] = useState(null);
  const [mensagem, setMensagem] = useState("Sincronizando...");
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);

  async function atualizarDados() {
    if (ocupado.current) return;
    ocupado.current = true;

    try {
      const [respostaLED, respostaLDR] = await Promise.all([
        api.getLED(),
        api.getLuminosidade(),
      ]);
      const valorLED = String(respostaLED.data.value).trim().toLowerCase();
      const valorLDR = Number(respostaLDR.data.value);

      if (valorLED === "true" || valorLED === "false") {
        setEstadoLed(valorLED === "true");
      }
      if (Number.isFinite(valorLDR) && valorLDR >= 0 && valorLDR <= 100) {
        setLuminosidade(valorLDR);
      }
      setMensagem("Dados sincronizados");
    } catch (error) {
      setMensagem("Não foi possível consultar os feeds.");
    } finally {
      ocupado.current = false;
    }
  }

  useEffect(() => {
    atualizarDados();
    const intervalo = setInterval(atualizarDados, 3000);
    return () => clearInterval(intervalo);
  }, []);

  async function alternarLed() {
    if (ocupado.current || estadoLed === null) return;
    ocupado.current = true;
    setEnviando(true);
    const novoEstado = !estadoLed;

    try {
      await api.toggleLED({ value: String(novoEstado) });
      setEstadoLed(novoEstado);
      setMensagem("Comando enviado");
    } catch (error) {
      setMensagem("Não foi possível enviar o comando.");
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  return (
    <>
      <a className="atalho" href="#conteudo">Ir para o conteúdo principal</a>

      <header className="topo">
        <h1>Controle de iluminação IoT</h1>
        <p>Controle do LED e monitoramento da luminosidade.</p>
      </header>

      <main id="conteudo" className="conteudo" tabIndex={-1}>
        <section className="card" aria-labelledby="secao-led">
          <h2 id="secao-led">Controle do LED</h2>

          {/* A mudança de estado pode ser anunciada pelo leitor de tela */}
          <p role="status" aria-live="polite">
            Estado atual: <strong>{estadoLed === null ? "Aguardando leitura" : estadoLed ? "Ligado" : "Desligado"}</strong>
          </p>

          {/* Rótulo fixo, com estado pressionado indicado pelo aria-pressed */}
          <button
            type="button"
            onClick={alternarLed}
            aria-pressed={estadoLed === true}
            disabled={enviando || estadoLed === null}
            className="botao-principal"
          >
            Alternar LED
          </button>
          <p>{estadoLed === null ? "Aguardando sincronização." : estadoLed ? "Pressione para desligar." : "Pressione para ligar."}</p>
        </section>

        <section className="card" aria-labelledby="secao-ldr">
          <h2 id="secao-ldr">Luminosidade</h2>
          <p>
            Valor atual: <strong>{luminosidade === null ? "Aguardando leitura" : `${luminosidade}%`}</strong>
          </p>
          <p>
            Ambiente: <strong>{luminosidade === null ? "Não identificado" : luminosidade < 30 ? "Escuro" : "Claro"}</strong>
          </p>
        </section>

        <p className="mensagem" role="status" aria-live="polite">{mensagem}</p>
      </main>
    </>
  );
}

export default App;