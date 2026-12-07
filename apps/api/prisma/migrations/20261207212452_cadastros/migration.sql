-- CreateEnum
CREATE TYPE "TipoContato" AS ENUM ('bolsista', 'nao_bolsista');

-- CreateEnum
CREATE TYPE "Publico" AS ENUM ('todos', 'bolsistas', 'nao_bolsistas');

-- CreateTable
CREATE TABLE "contatos" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "endereco" TEXT,
    "tipo" "TipoContato" NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "max_envios_dia" INTEGER,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contatos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuracoes" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "max_envios_dia_padrao" INTEGER NOT NULL DEFAULT 1,
    "fuso_horario" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    "intervalo_min_s" INTEGER NOT NULL DEFAULT 5,
    "intervalo_max_s" INTEGER NOT NULL DEFAULT 15,

    CONSTRAINT "configuracoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "periodos" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "data_inicio" DATE NOT NULL,
    "data_fim" DATE NOT NULL,
    "hora_inicio" TEXT NOT NULL,
    "hora_fim" TEXT NOT NULL,
    "dias_semana" INTEGER[],
    "publico" "Publico" NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "periodos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "templates" (
    "id" SERIAL NOT NULL,
    "periodo_id" INTEGER NOT NULL,
    "texto" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contatos_telefone_key" ON "contatos"("telefone");

-- CreateIndex
CREATE INDEX "contatos_nome_idx" ON "contatos"("nome");

-- CreateIndex
CREATE INDEX "templates_periodo_id_idx" ON "templates"("periodo_id");

-- AddForeignKey
ALTER TABLE "templates" ADD CONSTRAINT "templates_periodo_id_fkey" FOREIGN KEY ("periodo_id") REFERENCES "periodos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Regras que o schema do Prisma não expressa.
ALTER TABLE "contatos"
  ADD CONSTRAINT "contatos_max_envios_dia_check" CHECK ("max_envios_dia" >= 1);

ALTER TABLE "configuracoes"
  ADD CONSTRAINT "configuracoes_linha_unica_check" CHECK ("id" = 1),
  ADD CONSTRAINT "configuracoes_max_envios_check" CHECK ("max_envios_dia_padrao" >= 1),
  ADD CONSTRAINT "configuracoes_intervalo_check"
    CHECK ("intervalo_min_s" >= 1 AND "intervalo_max_s" >= "intervalo_min_s");

ALTER TABLE "periodos"
  ADD CONSTRAINT "periodos_datas_check" CHECK ("data_fim" >= "data_inicio"),
  ADD CONSTRAINT "periodos_horas_check" CHECK ("hora_fim" > "hora_inicio");

INSERT INTO "configuracoes" ("id") VALUES (1);

-- Máximo de 5 templates por período. O bloqueio do período serializa
-- inserções simultâneas.
CREATE FUNCTION "limitar_templates"() RETURNS trigger AS $$
BEGIN
  PERFORM 1 FROM "periodos" WHERE "id" = NEW."periodo_id" FOR UPDATE;
  IF (SELECT count(*) FROM "templates"
      WHERE "periodo_id" = NEW."periodo_id" AND "id" <> NEW."id") >= 5 THEN
    RAISE EXCEPTION 'um período aceita no máximo 5 templates'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "templates_limite"
  BEFORE INSERT OR UPDATE OF "periodo_id" ON "templates"
  FOR EACH ROW EXECUTE FUNCTION "limitar_templates"();
