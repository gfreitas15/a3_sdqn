import express from "express";
import prisma from "../utils/prisma.js";

const router = express.Router();

const chave = (params) => ({
  alunoId_aulaId: { alunoId: Number(params.alunoId), aulaId: Number(params.aulaId) },
});

// GET /inscricoes
router.get("/", async (req, res) => {
  try {
    const inscricoes = await prisma.inscricao.findMany({ orderBy: { dataInscricao: "asc" } });
    res.json(inscricoes);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: "Erro ao listar inscrições" });
  }
});

// GET /inscricoes/:alunoId/:aulaId
router.get("/:alunoId/:aulaId", async (req, res) => {
  try {
    const inscricao = await prisma.inscricao.findUnique({ where: chave(req.params) });
    if (!inscricao) return res.status(404).json({ erro: "Inscrição não encontrada" });
    res.json(inscricao);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: "Erro ao buscar inscrição" });
  }
});

// POST /inscricoes
router.post("/", async (req, res) => {
  const alunoId = Number(req.body?.alunoId);
  const aulaId = Number(req.body?.aulaId);

  if (!Number.isInteger(alunoId) || !Number.isInteger(aulaId)) {
    return res.status(400).json({ erro: "alunoId e aulaId são obrigatórios e devem ser números inteiros" });
  }

  try {
    const [aluno, aula] = await Promise.all([
      prisma.aluno.findUnique({ where: { id: alunoId } }),
      prisma.aula.findUnique({ where: { id: aulaId }, include: { _count: { select: { inscricoes: true } } } }),
    ]);

    if (!aluno) return res.status(404).json({ erro: "Aluno não encontrado" });
    if (!aula) return res.status(404).json({ erro: "Aula não encontrada" });

    if (aula.dataHora < new Date()) {
      return res.status(400).json({ erro: "Não é possível se inscrever em uma aula que já aconteceu" });
    }

    if (aluno.nivel !== aula.nivel) {
      return res.status(400).json({ erro: `Nível do aluno (${aluno.nivel}) diferente do nível da aula (${aula.nivel})` });
    }

    const jaInscrito = await prisma.inscricao.findUnique({
      where: { alunoId_aulaId: { alunoId, aulaId } },
    });
    if (jaInscrito) return res.status(409).json({ erro: "Aluno já está inscrito nesta aula" });

    if (aula._count.inscricoes >= aula.vagas) {
      return res.status(409).json({ erro: "Aula sem vagas disponíveis" });
    }

    const inscricao = await prisma.inscricao.create({ data: { alunoId, aulaId } });
    res.status(201).json({ ...inscricao, vagasRestantes: aula.vagas - aula._count.inscricoes - 1 });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: "Não foi possível realizar a inscrição" });
  }
});

// DELETE /inscricoes/:alunoId/:aulaId
router.delete("/:alunoId/:aulaId", async (req, res) => {
  try {
    await prisma.inscricao.delete({ where: chave(req.params) });
    res.json({ mensagem: "Inscrição cancelada com sucesso" });
  } catch (erro) {
    console.error(erro);
    res.status(404).json({ erro: "Inscrição não encontrada" });
  }
});

export default router;