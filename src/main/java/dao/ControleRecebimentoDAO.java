package dao;

import conexao.Conexao;
import model.RecebimentoMovimentacao;
import util.RecebimentoUtil;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.util.ArrayList;
import java.util.List;

public class ControleRecebimentoDAO {

    public ControleRecebimentoDAO() {
    }

    public List<RecebimentoMovimentacao> listar(int idFilial, String tipo, String status, String busca) throws SQLException {
        StringBuilder sql = new StringBuilder(
                "SELECT n.id, n.id_filial, f.origem_codigo, f.sufixo, n.id_fornecedor, n.parceiro_nome, " +
                "       n.tipo_movimentacao, n.direcao, n.numero_nota, n.pedido_cross, n.data_emissao, " +
                "       n.data_recebida, n.data_lancamento, n.qtd_itens, n.valor_total, n.responsavel, " +
                "       n.status_entrada, n.motivo_pendencia, n.observacao, " +
                "       (SELECT COUNT(*) FROM controle_recebimento_anexo a WHERE a.id_nota = n.id) AS qtd_anexos " +
                "FROM controle_recebimento_nota n " +
                "JOIN filiais f ON f.id_filial = n.id_filial " +
                "WHERE n.id_filial = ? "
        );

        List<Object> params = new ArrayList<>();
        params.add(idFilial);

        String tipoLimpo = RecebimentoUtil.trimToNull(tipo);
        if (tipoLimpo != null && !"TODOS".equalsIgnoreCase(tipoLimpo)) {
            sql.append("AND n.tipo_movimentacao = ? ");
            params.add(tipoLimpo);
        }

        String statusLimpo = RecebimentoUtil.trimToNull(status);
        if (statusLimpo != null && !"TODOS".equalsIgnoreCase(statusLimpo)) {
            sql.append("AND n.status_entrada = ? ");
            params.add(statusLimpo);
        }

        String buscaLimpa = RecebimentoUtil.trimToNull(busca);
        if (buscaLimpa != null) {
            sql.append("AND (LOWER(COALESCE(n.numero_nota, '')) LIKE ? " +
                       " OR LOWER(COALESCE(n.pedido_cross, '')) LIKE ? " +
                       " OR LOWER(COALESCE(n.parceiro_nome, '')) LIKE ?) ");
            String like = "%" + buscaLimpa.toLowerCase() + "%";
            params.add(like);
            params.add(like);
            params.add(like);
        }

        sql.append("ORDER BY n.id DESC LIMIT 200");

        List<RecebimentoMovimentacao> lista = new ArrayList<>();
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql.toString())) {

            for (int i = 0; i < params.size(); i++) {
                ps.setObject(i + 1, params.get(i));
            }

            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    RecebimentoMovimentacao item = new RecebimentoMovimentacao();
                    item.setId(rs.getLong("id"));
                    item.setIdFilial(rs.getInt("id_filial"));
                    item.setOrigemCodigo((Integer) rs.getObject("origem_codigo"));
                    item.setSufixo(rs.getString("sufixo"));
                    item.setIdFornecedor((Long) rs.getObject("id_fornecedor"));
                    item.setParceiroNome(rs.getString("parceiro_nome"));
                    item.setTipoMovimentacao(rs.getString("tipo_movimentacao"));
                    item.setDirecao(rs.getString("direcao"));
                    item.setNumeroNota(rs.getString("numero_nota"));
                    item.setPedidoCross(rs.getString("pedido_cross"));
                    item.setDataEmissao(RecebimentoUtil.toLocalDate(rs.getDate("data_emissao")));
                    item.setDataRecebida(RecebimentoUtil.toLocalDate(rs.getDate("data_recebida")));
                    item.setDataLancamento(RecebimentoUtil.toLocalDate(rs.getDate("data_lancamento")));
                    item.setQtdItens(rs.getBigDecimal("qtd_itens"));
                    item.setValorTotal(rs.getBigDecimal("valor_total"));
                    item.setResponsavel(rs.getString("responsavel"));
                    item.setStatusEntrada(rs.getString("status_entrada"));
                    item.setMotivoPendencia(rs.getString("motivo_pendencia"));
                    item.setObservacao(rs.getString("observacao"));
                    item.setQtdAnexos(rs.getInt("qtd_anexos"));
                    lista.add(item);
                }
            }
        }
        return lista;
    }

    public long inserir(RecebimentoMovimentacao item) throws SQLException {
        String sql =
                "INSERT INTO controle_recebimento_nota " +
                "(id_filial, id_fornecedor, parceiro_nome, tipo_movimentacao, direcao, numero_nota, " +
                " pedido_cross, data_emissao, data_recebida, data_lancamento, qtd_itens, valor_total, " +
                " origem_codigo, responsavel, status_entrada, motivo_pendencia, observacao) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id";

        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setInt(1, item.getIdFilial());
            ps.setObject(2, item.getIdFornecedor(), Types.BIGINT);
            ps.setObject(3, item.getParceiroNome(), Types.VARCHAR);
            ps.setString(4, item.getTipoMovimentacao());
            ps.setString(5, item.getDirecao());
            ps.setObject(6, item.getNumeroNota(), Types.VARCHAR);
            ps.setObject(7, item.getPedidoCross(), Types.VARCHAR);
            ps.setObject(8, RecebimentoUtil.toSqlDate(item.getDataEmissao()), Types.DATE);
            ps.setObject(9, RecebimentoUtil.toSqlDate(item.getDataRecebida()), Types.DATE);
            ps.setObject(10, RecebimentoUtil.toSqlDate(item.getDataLancamento()), Types.DATE);
            ps.setBigDecimal(11, item.getQtdItens());
            ps.setBigDecimal(12, item.getValorTotal());
            ps.setObject(13, item.getOrigemCodigo(), Types.INTEGER);
            ps.setObject(14, item.getResponsavel(), Types.VARCHAR);
            ps.setString(15, item.getStatusEntrada());
            ps.setObject(16, item.getMotivoPendencia(), Types.VARCHAR);
            ps.setObject(17, item.getObservacao(), Types.VARCHAR);

            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? rs.getLong(1) : 0L;
            }
        }
    }

    public boolean darBaixaPendencia(long idNota, String observacaoExtra) throws SQLException {
        String sql =
                "UPDATE controle_recebimento_nota " +
                "SET status_entrada = 'OK', motivo_pendencia = NULL, atualizado_em = NOW(), " +
                "    observacao = CASE " +
                "        WHEN observacao IS NULL OR observacao = '' THEN COALESCE(?, 'Baixa de pendência realizada') " +
                "        ELSE observacao || ' | ' || COALESCE(?, 'Baixa de pendência realizada') " +
                "    END " +
                "WHERE id = ?";

        String obs = RecebimentoUtil.trimToNull(observacaoExtra);
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setObject(1, obs, Types.VARCHAR);
            ps.setObject(2, obs, Types.VARCHAR);
            ps.setLong(3, idNota);
            return ps.executeUpdate() > 0;
        }
    }

    public void registrarAnexo(long idNota, String categoria, String nomeOriginal,
                               String caminhoArquivo, String mimeType, long tamanhoBytes,
                               String enviadoPor) throws SQLException {
        String sql =
                "INSERT INTO controle_recebimento_anexo " +
                "(id_nota, categoria, nome_arquivo, caminho_arquivo, mime_type, tamanho_bytes, enviado_por) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?)";

        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idNota);
            ps.setString(2, categoria);
            ps.setString(3, nomeOriginal);
            ps.setString(4, caminhoArquivo);
            ps.setObject(5, mimeType, Types.VARCHAR);
            ps.setLong(6, tamanhoBytes);
            ps.setObject(7, RecebimentoUtil.trimToNull(enviadoPor), Types.VARCHAR);
            ps.executeUpdate();
        }
    }
}