package dao;

import conexao.Conexao;
import controller.RelatorioRecebimentoServlet.FiltroRelatorio;
import dto.RelatorioRecebimentoDTO;
import model.Filial;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public class RelatorioRecebimentoDAO {

    public RelatorioRecebimentoDTO consultar(FiltroRelatorio filtro, String usuarioLogado) throws SQLException {
        RelatorioRecebimentoDTO dto = new RelatorioRecebimentoDTO();
        dto.ok = true;

        dto.meta.emitidoEm = OffsetDateTime.now().toString();
        dto.meta.usuario = usuarioLogado;
        dto.meta.criterioData = filtro.criterioData;
        dto.meta.escopoFilial = filtro.escopoFilial;
        dto.meta.filiaisSolicitadas = new ArrayList<>(filtro.filiaisIds);
        dto.meta.filiaisPermitidas = new ArrayList<>(filtro.filiaisIds);

        if (filtro.filiaisIds == null || filtro.filiaisIds.isEmpty()) {
            return dto;
        }

        String colunaData = resolverColunaData(filtro.criterioData);
        List<Object> params = new ArrayList<>();
        String whereSql = buildWhere(filtro, colunaData, params);

        String sql = """
            SELECT
                n.id,
                n.id_filial,
                COALESCE(CAST(f.origem_codigo AS VARCHAR), CAST(n.origem_codigo AS VARCHAR), CAST(n.id_filial AS VARCHAR)) AS codigo_origem,
                COALESCE(f.sufixo, CAST(n.id_filial AS VARCHAR)) AS filial_sigla,
                COALESCE(f.nome_empresa, '') AS filial_nome,
                COALESCE(CAST(t.codigo AS VARCHAR), CAST(n.id_tipo_movimentacao AS VARCHAR), '') AS tipo_codigo,
                COALESCE(t.descricao, CAST(n.id_tipo_movimentacao AS VARCHAR), '-') AS tipo_descricao,
                COALESCE(n.direcao, t.direcao_padrao, '') AS direcao,
                COALESCE(p.sigla, n.planejamento, '-') AS plan_sigla,
                COALESCE(p.descricao, '') AS plan_descricao,
                COALESCE(n.parceiro_nome, '') AS parceiro_nome,
                COALESCE(n.numero_nota, '') AS numero_nota,
                COALESCE(n.pedido_cross, '') AS pedido_cross,
                n.data_emissao,
                n.data_recebida,
                n.data_lancamento,
                COALESCE(n.qtd_itens, 0) AS qtd_itens,
                COALESCE(n.valor_total, 0) AS valor_total,
                COALESCE(n.usuario_operacao, n.responsavel, '') AS usuario_operacao,
                UPPER(COALESCE(s.codigo, CAST(n.id_status_recebimento AS VARCHAR), 'PENDENTE')) AS status_codigo,
                COALESCE(s.descricao, CAST(n.id_status_recebimento AS VARCHAR), 'Pendente') AS status_descricao,
                COALESCE(anx.qtd_anexos, 0) AS qtd_anexos
            FROM controle_recebimento_nota n
            LEFT JOIN filiais f ON f.id_filial = n.id_filial
            LEFT JOIN tipo_movimentacao_recebimento t ON t.id = n.id_tipo_movimentacao
            LEFT JOIN planejamento p ON p.id = n.id_planejamento
            LEFT JOIN status_recebimento s ON s.id = n.id_status_recebimento
            LEFT JOIN (
                SELECT id_nota, COUNT(*) AS qtd_anexos
                FROM controle_recebimento_anexo
                GROUP BY id_nota
            ) anx ON anx.id_nota = n.id
            WHERE %s
            ORDER BY %s DESC, n.id DESC
            """.formatted(whereSql, colunaData);

        Map<Integer, RelatorioRecebimentoDTO.FilialResumoDTO> mapaFiliais = new LinkedHashMap<>();
        Map<String, RelatorioRecebimentoDTO.ConsolidadoTipoDTO> mapaConsolidado = new LinkedHashMap<>();

        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            for (int i = 0; i < params.size(); i++) {
                ps.setObject(i + 1, params.get(i));
            }

            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    RelatorioRecebimentoDTO.ItemRelatorioDTO item = new RelatorioRecebimentoDTO.ItemRelatorioDTO();
                    item.id = rs.getLong("id");
                    item.idFilial = rs.getInt("id_filial");
                    item.filialSigla = rs.getString("filial_sigla");
                    item.tipoDescricao = rs.getString("tipo_descricao");
                    item.direcao = rs.getString("direcao");
                    item.planejamentoSigla = rs.getString("plan_sigla");
                    item.planejamentoDescricao = rs.getString("plan_descricao");
                    item.parceiroNome = rs.getString("parceiro_nome");
                    item.numeroNota = rs.getString("numero_nota");
                    item.pedidoCross = rs.getString("pedido_cross");
                    item.dataEmissao = toIsoDate(rs.getDate("data_emissao"));
                    item.dataRecebida = toIsoDate(rs.getDate("data_recebida"));
                    item.dataLancamento = toIsoDate(rs.getDate("data_lancamento"));
                    item.qtdItens = safeBigDecimal(rs.getBigDecimal("qtd_itens"));
                    item.valorTotal = safeBigDecimal(rs.getBigDecimal("valor_total"));
                    item.usuarioOperacao = rs.getString("usuario_operacao");
                    item.statusCodigo = rs.getString("status_codigo");
                    item.statusDescricao = rs.getString("status_descricao");
                    item.qtdAnexos = rs.getInt("qtd_anexos");

                    dto.itens.add(item);

                    String tipoCodigo = rs.getString("tipo_codigo");
                    String codigoOrigem = rs.getString("codigo_origem");
                    String filialNome = rs.getString("filial_nome");

                    acumularKpis(dto.kpis, item);
                    acumularPorFilial(mapaFiliais, item, codigoOrigem, filialNome);
                    acumularConsolidadoTipo(mapaConsolidado, item, tipoCodigo);
                }
            }
        }

        dto.porFilial.addAll(mapaFiliais.values());
        dto.consolidadoTipo.addAll(mapaConsolidado.values());
        return dto;
    }
    
    public List<Filial> listarFiliaisPermitidasUsuario(int usuarioId) throws SQLException {
        String sql = """
            SELECT f.id_filial, f.origem_codigo, f.sufixo, f.nome_empresa, uu.e_padrao
            FROM usuario_unidades uu
            JOIN filiais f ON f.id_filial = uu.unidade_id
            WHERE uu.usuario_id = ?
            ORDER BY uu.e_padrao DESC, f.origem_codigo ASC
            """;

        List<Filial> lista = new ArrayList<>();
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, usuarioId);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    Filial f = new Filial();
                    f.setIdFilial(rs.getInt("id_filial"));
                    f.setOrigemCodigo(rs.getInt("origem_codigo"));
                    f.setSufixo(rs.getString("sufixo"));
                    f.setNomeEmpresa(rs.getString("nome_empresa"));
                    lista.add(f);
                }
            }
        }
        return lista;
    }

    private String resolverColunaData(String criterio) {
        if (criterio == null) return "n.data_lancamento";
        return switch (criterio.trim().toUpperCase(Locale.ROOT)) {
            case "RECEBIDA" -> "n.data_recebida";
            case "EMISSAO" -> "n.data_emissao";
            default -> "n.data_lancamento";
        };
    }

    private String buildWhere(FiltroRelatorio filtro, String colunaData, List<Object> params) {
        StringBuilder sb = new StringBuilder();

        List<Integer> idsUnicos = filtro.filiaisIds.stream().distinct().toList();

        sb.append("n.id_filial IN (");
        for (int i = 0; i < idsUnicos.size(); i++) {
            if (i > 0) sb.append(", ");
            sb.append("?");
            params.add(idsUnicos.get(i));
        }
        sb.append(")");

        if (filtro.dataInicio != null && !filtro.dataInicio.isBlank()) {
            sb.append(" AND ").append(colunaData).append(" >= ?");
            params.add(Date.valueOf(filtro.dataInicio.trim()));
        }
        if (filtro.dataFim != null && !filtro.dataFim.isBlank()) {
            sb.append(" AND ").append(colunaData).append(" <= ?");
            params.add(Date.valueOf(filtro.dataFim.trim()));
        }

        if (filtro.direcao != null && !"TODOS".equalsIgnoreCase(filtro.direcao)) {
            sb.append(" AND UPPER(COALESCE(n.direcao, '')) = ?");
            params.add(filtro.direcao.trim().toUpperCase(Locale.ROOT));
        }

        if (filtro.tipo != null && !"TODOS".equalsIgnoreCase(filtro.tipo)) {
            sb.append(" AND UPPER(COALESCE(CAST(t.codigo AS VARCHAR), CAST(n.id_tipo_movimentacao AS VARCHAR), '')) = ?");
            params.add(filtro.tipo.trim().toUpperCase(Locale.ROOT));
        }

        String status = filtro.status != null ? filtro.status.trim().toUpperCase(Locale.ROOT) : "ATIVOS";
        String exprStatus = "UPPER(COALESCE(s.codigo, CAST(n.id_status_recebimento AS VARCHAR), 'PENDENTE'))";
        if ("ATIVOS".equals(status)) {
            sb.append(" AND ").append(exprStatus).append(" <> 'CANCELADO'");
        } else if (!"TODOS".equals(status)) {
            sb.append(" AND ").append(exprStatus).append(" = ?");
            params.add(status);
        }

        if (filtro.busca != null && !filtro.busca.isBlank()) {
            String like = "%" + filtro.busca.trim().toLowerCase(Locale.ROOT) + "%";
            sb.append("""
                 AND (
                    CAST(n.id AS VARCHAR) LIKE ?
                    OR LOWER(COALESCE(n.numero_nota, '')) LIKE ?
                    OR LOWER(COALESCE(n.pedido_cross, '')) LIKE ?
                    OR LOWER(COALESCE(n.parceiro_nome, '')) LIKE ?
                    OR LOWER(COALESCE(p.sigla, n.planejamento, '')) LIKE ?
                    OR LOWER(COALESCE(p.descricao, '')) LIKE ?
                 )
                """);
            for (int i = 0; i < 6; i++) {
                params.add(like);
            }
        }

        return sb.toString();
    }

    private void acumularKpis(RelatorioRecebimentoDTO.KpisDTO kpis, RelatorioRecebimentoDTO.ItemRelatorioDTO item) {
        kpis.qtdTotal++;
        if (item.qtdAnexos <= 0) {
            kpis.qtdSemFoto++;
        }

        String status = item.statusCodigo != null ? item.statusCodigo.toUpperCase(Locale.ROOT) : "PENDENTE";
        String direcao = item.direcao != null ? item.direcao.toUpperCase(Locale.ROOT) : "";

        if ("CANCELADO".equals(status)) {
            kpis.qtdCancelados++;
            kpis.valorCancelados = kpis.valorCancelados.add(item.valorTotal);
            return;
        }

        if ("FINALIZADO".equals(status) || "OK".equals(status)) {
            kpis.qtdFinalizados++;
        } else {
            kpis.qtdPendentes++;
        }

        kpis.valorOperacionalAtivo = kpis.valorOperacionalAtivo.add(item.valorTotal);

        if ("RECEBIDA".equals(direcao)) {
            kpis.qtdRecebidas++;
            kpis.valorRecebidas = kpis.valorRecebidas.add(item.valorTotal);
        } else if ("EMITIDA".equals(direcao)) {
            kpis.qtdEmitidas++;
            kpis.valorEmitidas = kpis.valorEmitidas.add(item.valorTotal);
        }
    }

    private void acumularPorFilial(
            Map<Integer, RelatorioRecebimentoDTO.FilialResumoDTO> mapa,
            RelatorioRecebimentoDTO.ItemRelatorioDTO item,
            String codigoOrigem,
            String filialNome
    ) {
        RelatorioRecebimentoDTO.FilialResumoDTO f = mapa.computeIfAbsent(item.idFilial, k -> {
            RelatorioRecebimentoDTO.FilialResumoDTO novo = new RelatorioRecebimentoDTO.FilialResumoDTO();
            novo.idFilial = item.idFilial;
            novo.codigoOrigem = codigoOrigem;
            novo.sigla = item.filialSigla;
            novo.nome = filialNome;
            return novo;
        });

        f.qtdNotas++;
        f.qtdItens += item.qtdItens.intValue();

        String status = item.statusCodigo != null ? item.statusCodigo.toUpperCase(Locale.ROOT) : "PENDENTE";
        if ("CANCELADO".equals(status)) {
            f.cancelados++;
        } else {
            f.valorAtivo = f.valorAtivo.add(item.valorTotal);
            if (!"FINALIZADO".equals(status) && !"OK".equals(status)) {
                f.pendentes++;
            }
        }
    }

    private void acumularConsolidadoTipo(
            Map<String, RelatorioRecebimentoDTO.ConsolidadoTipoDTO> mapa,
            RelatorioRecebimentoDTO.ItemRelatorioDTO item,
            String tipoCodigo
    ) {
        String status = item.statusCodigo != null ? item.statusCodigo.toUpperCase(Locale.ROOT) : "PENDENTE";
        if ("CANCELADO".equals(status)) {
            return;
        }

        String chave = (item.direcao + "|" + tipoCodigo + "|" + item.planejamentoSigla)
                .toUpperCase(Locale.ROOT);

        RelatorioRecebimentoDTO.ConsolidadoTipoDTO c = mapa.computeIfAbsent(chave, k -> {
            RelatorioRecebimentoDTO.ConsolidadoTipoDTO novo = new RelatorioRecebimentoDTO.ConsolidadoTipoDTO();
            novo.direcao = item.direcao;
            novo.tipoCodigo = tipoCodigo;
            novo.tipoDescricao = item.tipoDescricao;
            novo.planejamentoSigla = item.planejamentoSigla;
            novo.planejamentoDescricao = item.planejamentoDescricao;
            return novo;
        });

        c.qtdNotas++;
        c.qtdItens += item.qtdItens.intValue();
        c.valorAtivo = c.valorAtivo.add(item.valorTotal);
    }

    private BigDecimal safeBigDecimal(BigDecimal v) {
        return v != null ? v : BigDecimal.ZERO;
    }

    private String toIsoDate(Date d) {
        return d != null ? d.toLocalDate().toString() : null;
    }
}