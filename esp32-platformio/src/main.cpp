#include<Arduino.h>
#include"AdafruitIO_WiFi.h"
#include"secrets.h"

// Pinos do circuito
const int LED_PIN = 14;
const int BOTAO_PIN = 27;
const int LDR_PIN = 34;

// Conexão com o Adafruit IO
AdafruitIO_WiFi io(IO_USERNAME, IO_KEY, WIFI_SSID, WIFI_PASS);
AdafruitIO_Feed *feedEstadoLed = io.feed("estadoled");
AdafruitIO_Feed *feedLuminosidade = io.feed("luminosidade");
AdafruitIO_Feed *feedModoAutomatico = io.feed("modoautomatico");
AdafruitIO_Feed *feedLimiteLuz = io.feed("limiteluz");

// Estado compartilhado do LED
bool estadoLed = false;

// Modo automático: LED controlado pela luminosidade
bool modoAutomatico = false;
int limiteLuz = 30;

// Controle de debounce do botão
int ultimaLeituraBotao = HIGH;
int estadoBotaoEstavel = HIGH;
unsigned long ultimaMudancaBotao = 0;
const unsigned long TEMPO_DEBOUNCE = 50;

// Controle do envio periódico do LDR
unsigned long ultimoEnvioLdr = 0;
const unsigned long INTERVALO_LDR = 3000;
int luminosidadeAnterior = -1;

// Protótipos das funções
void handleEstadoLed(AdafruitIO_Data *data);
void handleModoAutomatico(AdafruitIO_Data *data);
void handleLimiteLuz(AdafruitIO_Data *data);
void aplicarModoAutomatico(int luminosidadeAtual);
void atualizarLed();
void publicarEstadoLed();
void verificarBotao();
int lerLuminosidadePercentual();

void setup()
{
    Serial.begin(115200);

    pinMode(LED_PIN, OUTPUT);
    digitalWrite(LED_PIN, LOW);
    pinMode(BOTAO_PIN, INPUT_PULLUP);

    // ADC de 12 bits: valores de 0 a 4095
    analogReadResolution(12);
    pinMode(LDR_PIN, INPUT);

    // Registra as callbacks que recebem comandos remotos
    feedEstadoLed->onMessage(handleEstadoLed);
    feedModoAutomatico->onMessage(handleModoAutomatico);
    feedLimiteLuz->onMessage(handleLimiteLuz);

    Serial.println("Conectando ao Adafruit IO...");
    io.connect();

    while (io.status() < AIO_CONNECTED)
    {
        Serial.print(".");
        delay(500);
    }

    Serial.println();
    Serial.println(io.statusText());

    // Recupera os últimos valores armazenados nos feeds
    feedModoAutomatico->get();
    feedLimiteLuz->get();
    feedEstadoLed->get();

    // Aguarda as respostas dos feeds antes da primeira leitura do LDR
    ultimoEnvioLdr = millis();
}

void loop()
{
    // Mantém a comunicação ativa e processa mensagens
    io.run();
    verificarBotao();

    // Realiza uma nova leitura a cada 3 segundos
    if (millis() - ultimoEnvioLdr >= INTERVALO_LDR)
    {
        ultimoEnvioLdr = millis();
        int luminosidadeAtual = lerLuminosidadePercentual();

        Serial.print("Luminosidade: ");
        Serial.print(luminosidadeAtual);
        Serial.println("%");

        // Publica somente quando o valor se alterar
        if (luminosidadeAtual != luminosidadeAnterior)
        {
            if (feedLuminosidade->save(luminosidadeAtual))
            {
                luminosidadeAnterior = luminosidadeAtual;
            }
        }

        // No modo automático, o LED acompanha a luminosidade
        if (modoAutomatico)
        {
            aplicarModoAutomatico(luminosidadeAtual);
        }
    }
}

// Callback: recebe um comando publicado no feed estadoled
void handleEstadoLed(AdafruitIO_Data *data)
{
    // Comandos manuais são ignorados no modo automático
    if (modoAutomatico)
    {
        Serial.println("Comando manual ignorado: modo automático ativo.");
        return;
    }

    String valorRecebido = data->toString();
    valorRecebido.trim();
    valorRecebido.toLowerCase();

    if (valorRecebido == "true")
    {
        estadoLed = true;
    }
    else if (valorRecebido == "false")
    {
        estadoLed = false;
    }
    else
    {
        Serial.println("Valor recebido não reconhecido.");
        return;
    }

    // Atualiza o LED sem publicar novamente o comando recebido
    atualizarLed();
    Serial.print("Estado recebido: ");
    Serial.println(valorRecebido);
}

// Callback: recebe o modo automático publicado no feed
void handleModoAutomatico(AdafruitIO_Data *data)
{
    String valorRecebido = data->toString();
    valorRecebido.trim();
    valorRecebido.toLowerCase();

    if (valorRecebido == "true")
    {
        modoAutomatico = true;
    }
    else if (valorRecebido == "false")
    {
        modoAutomatico = false;
    }
    else
    {
        Serial.println("Valor de modo automático não reconhecido.");
        return;
    }

    Serial.print("Modo automático: ");
    Serial.println(valorRecebido);
}

// Callback: recebe o limite de luz publicado no feed
void handleLimiteLuz(AdafruitIO_Data *data)
{
    String valorRecebido = data->toString();
    valorRecebido.trim();

    if (valorRecebido.length() == 0)
    {
        return;
    }

    int valor = valorRecebido.toInt();

    if (valor < 0 || valor > 100)
    {
        Serial.println("Limite de luz inválido.");
        return;
    }

    limiteLuz = valor;
    Serial.print("Limite de luz: ");
    Serial.print(limiteLuz);
    Serial.println("%");
}

// Liga o LED abaixo do limite e desliga no limite ou acima dele
void aplicarModoAutomatico(int luminosidadeAtual)
{
    bool novoEstado = luminosidadeAtual < limiteLuz;

    // Publica apenas quando o estado realmente mudar
    if (novoEstado != estadoLed)
    {
        estadoLed = novoEstado;
        atualizarLed();
        publicarEstadoLed();
    }
}

void atualizarLed()
{
    digitalWrite(LED_PIN, estadoLed ? HIGH : LOW);
}

void publicarEstadoLed()
{
    // String evita o warning de conversão de literal para char*
    String valor = estadoLed ? "true" : "false";

    if (feedEstadoLed->save(valor))
    {
        Serial.print("Estado enviado: ");
        Serial.println(valor);
    }
    else
    {
        Serial.println("Não foi possível publicar o estado.");
    }
}

void verificarBotao()
{
    int leituraAtual = digitalRead(BOTAO_PIN);

    // Registra o instante em que a leitura se alterou
    if (leituraAtual != ultimaLeituraBotao)
    {
        ultimaMudancaBotao = millis();
        ultimaLeituraBotao = leituraAtual;
    }

    // Aceita apenas alterações estáveis por 50 ms
    if (millis() - ultimaMudancaBotao >= TEMPO_DEBOUNCE)
    {
        if (leituraAtual != estadoBotaoEstavel)
        {
            estadoBotaoEstavel = leituraAtual;

            // INPUT_PULLUP: LOW indica pressionamento
            if (estadoBotaoEstavel == LOW)
            {
                // Comandos manuais são ignorados no modo automático
                if (modoAutomatico)
                {
                    Serial.println("Botão ignorado: modo automático ativo.");
                }
                else
                {
                    estadoLed = !estadoLed;
                    atualizarLed();
                    publicarEstadoLed();
                }
            }
        }
    }
}

int lerLuminosidadePercentual()
{
    // Lê o sinal analógico do divisor de tensão
    int leitura = analogRead(LDR_PIN);

    // Converte a escala do ADC para 0 a 100
    int percentual = map(leitura, 0, 4095, 0, 100);
    return constrain(percentual, 0, 100);
}