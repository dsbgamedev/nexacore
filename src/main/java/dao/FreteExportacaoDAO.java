package dao;

import conexao.Conexao;
import dto.FreteConsultaFiltro;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.text.SimpleDateFormat;
import java.util.Locale;

/**
 * DAO especializado na exportação de fretes em streaming.
 * Isola o controle de conexão/transação JDBC ({@code autoCommit=false}),
 * o mapeamento das colunas SQL e a formatação {@code pt-BR} fora do
 * {@code FreteServlet}, entregando cada linha pronta para Excel ou PDF.
 */
public class FreteExportacaoDAO {

	// DTO imutável com os campos já formatados na ordem esperada pelos relatórios
    public record LinhaExportacao(
            Object id,
            Object unidade,
            String dataCadastro,
            String hora,
            String notaFiscal,
            String transportadora,
            String origem,
            String destino,
            String volume,
            String pesoLiquido,
            String valorNf,
            String porcentagemFrete,
            String valorFrete,
            String observacao
    ) {}

    // Callback funcional para consumir cada linha sem acumular a consulta inteira em memória
    @FunctionalInterface
    public interface ConsumidorLinha {
        void aceitar(LinhaExportacao linha) throws Exception;
    }

    private static final Locale LOCALE_PT_BR = Locale.forLanguageTag("pt-BR");
    private final ConsultaFreteDAO consultaFreteDAO;

    public FreteExportacaoDAO(ConsultaFreteDAO consultaFreteDAO) {
        this.consultaFreteDAO = consultaFreteDAO;
    }

   // Abre conexão com autoCommit=false para streaming JDBC, mapeia cada registro e libera recursos
    public void exportarStreaming(FreteConsultaFiltro filtro, ConsumidorLinha consumidor) throws Exception {
        Connection conn = null;
        PreparedStatement stmt = null;
        ResultSet rs = null;

        try {
            conn = Conexao.conectar();
            // Necessário para cursor/streaming eficiente no PostgreSQL sem carregar tudo de uma vez
            conn.setAutoCommit(false);

            PreparedStatement[] stmtOut = new PreparedStatement[1];
            rs = consultaFreteDAO.consultarResultSetParaExportacao(conn, filtro, stmtOut);
            stmt = stmtOut[0];

            SimpleDateFormat dateFormat = new SimpleDateFormat("dd/MM/yyyy");
            SimpleDateFormat timeFormat = new SimpleDateFormat("HH:mm:ss");

            while (rs.next()) {
                consumidor.aceitar(mapearLinha(rs, dateFormat, timeFormat));
            }
        } finally {
            restaurarAutoCommit(conn);
            Conexao.fechar(rs, stmt, conn);
        }
    }
    
    // Converte uma linha do ResultSet em LinhaExportacao aplicando nulls e máscara pt-BR
    private LinhaExportacao mapearLinha(ResultSet rs, SimpleDateFormat dateFormat, SimpleDateFormat timeFormat)
            throws SQLException {
        java.sql.Date sqlDate = rs.getDate("data_lancamento");
        java.sql.Time sqlTime = rs.getTime("hora_lancamento");

        // Em JDBC, getDouble retorna 0.0 para NULL; rs.wasNull() garante o fallback exato
        double porcentagem = rs.getDouble("porcentagem_frete");
        String pctStr = rs.wasNull() ? "0,00%" : String.format(LOCALE_PT_BR, "%.2f%%", porcentagem);

        double volume = rs.getDouble("volume");
        String volStr = rs.wasNull() ? "0" : String.valueOf((int) volume);

        double pesoLiquido = rs.getDouble("peso_liquido");
        String pesoStr = rs.wasNull() ? "0,00 kg" : String.format(LOCALE_PT_BR, "%.2f kg", pesoLiquido);

        double valorNf = rs.getDouble("valor_nf");
        String nfStr = rs.wasNull() ? "R$ 0,00" : String.format(LOCALE_PT_BR, "R$ %.2f", valorNf);

        double valorFrete = rs.getDouble("valor_frete");
        String freteStr = rs.wasNull() ? "R$ 0,00" : String.format(LOCALE_PT_BR, "R$ %.2f", valorFrete);

        String transp = rs.getString("nome_transportadora");

        return new LinhaExportacao(
                rs.getObject("id"),
                rs.getObject("id_filial"),
                sqlDate != null ? dateFormat.format(sqlDate) : "",
                sqlTime != null ? timeFormat.format(sqlTime) : "",
                rs.getString("nota_fiscal"),
                transp != null ? transp : "N/A",
                rs.getString("nome_empresa"),
                rs.getString("nome_cliente"),
                volStr,
                pesoStr,
                nfStr,
                pctStr,
                freteStr,
                rs.getString("observacao")
        );
    }

   // Devolve a conexão ao estado padrão de autoCommit antes de fechar/retornar ao pool
    private void restaurarAutoCommit(Connection conn) {
        if (conn != null) {
            try {
                if (!conn.isClosed() && !conn.getAutoCommit()) {
                    conn.setAutoCommit(true);
                }
            } catch (SQLException ignored) {
            }
        }
    }
}