package dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;

import conexao.Conexao;
import model.Planejamento;

public class PlanejamentoDAO {

    public List<Planejamento> listarAtivos() throws SQLException {
        List<Planejamento> lista = new ArrayList<>();
        String sql = "SELECT id, sigla, descricao, ativo "
                   + "FROM planejamento "
                   + "WHERE ativo = TRUE "
                   + "ORDER BY sigla ASC";

        Connection conn = null;
        PreparedStatement ps = null;
        ResultSet rs = null;

        try {
            conn = Conexao.conectar();
            ps = conn.prepareStatement(sql);
            rs = ps.executeQuery();

            while (rs.next()) {
                Planejamento p = new Planejamento();
                p.setId(rs.getInt("id"));
                p.setSigla(rs.getString("sigla"));
                p.setDescricao(rs.getString("descricao"));
                p.setAtivo(rs.getBoolean("ativo"));
                lista.add(p);
            }
        } finally {
            Conexao.fechar(rs, ps, conn);
        }

        return lista;
    }
}