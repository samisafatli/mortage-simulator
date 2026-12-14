# Changelog

Todas as mudanças relevantes do Amortiza+. O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e as versões seguem o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [1.1.0] - 2026-12-14

### Adicionado
- **Seguros e taxas na parcela**: seguro MIP (sobre o saldo devedor), seguro DFI (sobre o valor do imóvel), taxa de administração mensal e TR, que corrige o saldo todo mês. A seção é opcional e já vem com valores típicos preenchidos.
- **Amortização extra**: pagamentos além da parcela, únicos, mensais ou anuais, com a escolha entre **reduzir o prazo** ou **reduzir a parcela**. O resultado mostra quando o financiamento termina, o tempo a menos e quanto se economiza de juros.
- **Exportar para PDF**: relatório com os dados, o resultado, os destaques, os seguros e taxas, a amortização extra, o comparativo SAC × Price, o gráfico do saldo e a evolução ano a ano. No celular abre o menu de compartilhar; no navegador, a janela de impressão.
- Verificação automática (CI) no GitHub: testes, checagem de tipos e lint em todo pull request.

### Alterado
- Atualizado para o **Expo SDK 58** (React Native 0.88, React 19.3) e para versões novas das bibliotecas. As vulnerabilidades apontadas pelo `npm audit` caíram de 47 (1 crítica, 7 altas) para 26 moderadas, todas em ferramentas de build e teste, nenhuma no app.
- "Parcela fixa" só aparece quando a parcela realmente não muda (Price sem seguros, sem TR e sem amortização extra que reduza a parcela).
- O aviso da tela inicial agora explica que seguros, taxas e TR podem ser incluídos na simulação.

### Corrigido
- Com TR, a parcela da Price aumenta ao longo do tempo, mas o resultado dizia "diminuindo até...". Agora diz "aumentando até..." nesse caso.
- A lista de simulações salvas mostrava "Parcela fixa" em simulações Price com seguros ou TR.

## [1.0.1]

Versão anterior: simulação SAC e Price, comparativo, gráfico do saldo, tabela de parcelas por ano e simulações salvas.

[1.1.0]: https://github.com/samisafatli/mortage-simulator/compare/841f432...v1.1.0
