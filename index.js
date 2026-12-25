require('dotenv').config();
    
    const {
        Client,
        GatewayIntentBits,
        Partials,
        EmbedBuilder,
        ActionRowBuilder,
        ButtonBuilder,
        StringSelectMenuBuilder,
        StringSelectMenuOptionBuilder,
        AttachmentBuilder,
        PermissionFlagsBits,
        ApplicationCommandOptionType,
        ModalBuilder,
        TextInputBuilder,
        TextInputStyle
    } = require('discord.js');
    
    const express = require('express');
    const fs = require('fs');
    const path = require('path');
    
    // ============================================================
    // BRAINROT / REGLAS CONFIGURATION (del primer index.js)
    // ============================================================
    const CLP_POR_USD = 959.47;
    const CANAL_REGLAS = '1549237877186236476';
    const GIF_NUEVO = 'https://cdn.discordapp.com/attachments/1525702007288102933/1568700771493478480/In_the_tropical_beach_scene_dc4134d8_1_1_1.gif';
    const GIF_REGLAS = GIF_NUEVO;
    const GIF_COMANDOS = GIF_NUEVO;
    const GIF_PRECIOS = 'https://www.image2url.com/r2/default/gifs/1796070393190-8bf96683-4f64-4c11-b5b9-4c77a05c8cb9.gif';
    const GIF_PANEL_MIDDLEMAN = 'https://cdn.discordapp.com/attachments/1535379520620593243/1568441259817697320/standard.gif';
    const GIF_PANEL_SOPORTE = 'https://cdn.discordapp.com/attachments/1561573847399014491/1568444617999786107/standard_1.gif';
    const CERBERUS_PATH = path.join(__dirname, 'cerberus.png');
    const CANAL_REGISTROS_MIDDLEMAN = '1555339131964489899';
    
    // Color opcional para embeds de paneles. Acepta HEX con o sin #.
    function obtenerColorPanel(valor, predeterminado) {
        if (valor == null || String(valor).trim() === '') return predeterminado;
        const hex = String(valor).trim().replace(/^#/, '');
        if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
        return Number.parseInt(hex, 16);
    }
    
    function opcionColorPanel() {
        return {
            name: 'color',
            description: 'Color HEX de la barra lateral (ej.: #00BFFF)',
            type: ApplicationCommandOptionType.String,
            required: false,
            min_length: 6,
            max_length: 7
        };
    }
    
    // ============================================================
    // SISTEMA DE SORTEOS THE GALACTICS
    // ============================================================
    const ARCHIVO_SORTEOS = path.join(__dirname, 'sorteos.json');
    let sorteos = [];
    try {
        if (fs.existsSync(ARCHIVO_SORTEOS)) {
            const datos = JSON.parse(fs.readFileSync(ARCHIVO_SORTEOS, 'utf8') || '[]');
            sorteos = Array.isArray(datos) ? datos : [];
        }
    } catch (error) {
        console.error('No se pudo cargar sorteos.json:', error);
    }
    function guardarSorteos() {
        fs.writeFileSync(ARCHIVO_SORTEOS, JSON.stringify(sorteos, null, 2), 'utf8');
    }
    function parsearDuracionSorteo(valor) {
        const m = String(valor || '').trim().match(/^(\d+)\s*(s|m|h|d|w|y)$/i);
        if (!m) return null;
        const n = Number(m[1]);
        const unidades = { s: 1000, m: 60000, h: 3600000, d: 86400000, w: 604800000, y: 31536000000 };
        const ms = n * unidades[m[2].toLowerCase()];
        return Number.isSafeInteger(ms) && ms > 0 && ms <= 31536000000 ? ms : null;
    }
    function colorSorteo(valor) {
        return ({ rojo: 0xE74C3C, verde: 0x2ECC71, azul: 0x3498DB, amarillo: 0xF1C40F, morado: 0x9B59B6, naranja: 0xE67E22, negro: 0x2B2D31 })[valor] || 0xE67E22;
    }
    function embedSorteo(s) {
        const e = new EmbedBuilder()
            .setColor(0xB30609)
            .setTitle(`🎉 ${s.titulo}`)
            .setDescription(`**Organizado por:** <@${s.hostId}>\n\nPulsa el botón para participar.\n\n**Participantes:** ${s.participantes.length}\n**Finaliza:** <t:${Math.floor(s.termina / 1000)}:R>`)
            .setFooter({ text: `The Galactics • Sorteo ${s.id}` })
            .setTimestamp(new Date(s.creado));
        if (s.imagen) e.setImage(s.imagen);
        return e;
    }
    function filaParticipar(s) {
        // Discord solo permite cuatro estilos de botón; se aproxima al color elegido por el host.
        const estilos = {
            rojo: 4,       // Danger
            verde: 3,      // Success
            azul: 1,       // Primary
            amarillo: 2,   // Secondary
            morado: 1,     // Primary
            naranja: 2,    // Secondary
            negro: 2       // Secondary
        };
        return new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`sorteo:entrar:${s.id}`)
                .setLabel('Participar')
                .setEmoji('🎉')
                .setStyle(estilos[s.color] || 3)
        );
    }

    // ============================================================
    // SISTEMA DE CÓDIGOS POR PARTES
    // ============================================================
    const ARCHIVO_CODIGOS = path.join(__dirname, 'codigos.json');
    let codigos = [];
    const temporizadoresCodigos = new Map();

    try {
        if (fs.existsSync(ARCHIVO_CODIGOS)) {
            const datosCodigos = JSON.parse(fs.readFileSync(ARCHIVO_CODIGOS, 'utf8') || '[]');
            codigos = Array.isArray(datosCodigos) ? datosCodigos : [];
        }
    } catch (error) {
        console.error('No se pudo cargar codigos.json:', error);
    }

    function guardarCodigos() {
        fs.writeFileSync(ARCHIVO_CODIGOS, JSON.stringify(codigos, null, 2), 'utf8');
    }

    function normalizarCodigo(valor) {
        return String(valor || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleUpperCase('es-CL');
    }

    function embedCodigo(codigo) {
        const completadas = (codigo.palabras || []).filter(p => String(p || '').trim()).length;
        return new EmbedBuilder()
            .setColor(0xB30609)
            .setTitle('Crear código')
            .setDescription(`Configura las **${codigo.palabras.length} partes** de tu código.\n\n**Completadas:** ${completadas}/${codigo.palabras.length}\nSelecciona cada parte para escribir su contenido.`)
            .setFooter({ text: 'The Galactics • Configuración de código' });
    }

    function componentesEditorCodigo(codigo) {
        const filas = [];
        // Discord permite hasta 25 opciones por menú; se divide el editor en páginas.
        for (let inicio = 0; inicio < codigo.palabras.length; inicio += 25) {
            const pagina = Math.floor(inicio / 25) + 1;
            const opciones = codigo.palabras.slice(inicio, inicio + 25).map((palabra, offset) => {
                const indice = inicio + offset;
                return {
                    label: `Parte ${indice + 1}`,
                    description: palabra ? 'Completada • Pulsa para editar' : 'Pendiente de completar',
                    value: String(indice + 1),
                };
            });
            const menu = new StringSelectMenuBuilder()
                .setCustomId(`codigo:parte:${codigo.id}:${pagina}`)
                .setPlaceholder(`Selecciona una parte (grupo ${pagina})`)
                .addOptions(opciones);
            filas.push(new ActionRowBuilder().addComponents(menu));
        }
        const completo = codigo.palabras.every(p => String(p || '').trim());
        if (completo) {
            filas.push(new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`codigo:iniciar:${codigo.id}`).setLabel('Iniciar').setStyle(3),
                new ButtonBuilder().setCustomId(`codigo:cancelar:${codigo.id}`).setLabel('Cancelar').setStyle(4)
            ));
        }
        return filas;
    }

    function modalParteCodigo(codigo, indice) {
        return new ModalBuilder()
            .setCustomId(`codigo:modal:${codigo.id}:${indice}`)
            .setTitle(`Configurar parte ${indice + 1}`)
            .addComponents(new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('palabra')
                    .setLabel(`Contenido de la parte ${indice + 1}`)
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
                    .setMaxLength(50)
            ));
    }

    async function enviarSiguienteParteCodigo(codigo) {
        if (!codigo || codigo.estado !== 'activo') return;
        if (codigo.indice >= codigo.palabras.length) return;

        const guild = await client.guilds.fetch(codigo.guildId).catch(() => null);
        const canal = guild ? await guild.channels.fetch(codigo.canalId).catch(() => null) : null;
        if (!canal || !canal.isTextBased() || !canal.send) {
            codigo.estado = 'error';
            guardarCodigos();
            temporizadoresCodigos.delete(codigo.id);
            return;
        }

        try {
            const mensaje = await canal.send(codigo.palabras[codigo.indice]);
            codigo.mensajesBot = Array.isArray(codigo.mensajesBot) ? codigo.mensajesBot : [];
            codigo.mensajesBot.push(mensaje.id);
            codigo.indice += 1;
            codigo.ultimoEnvioEn = Date.now();
            guardarCodigos();

            if (codigo.indice < codigo.palabras.length) {
                const timer = setTimeout(() => {
                    enviarSiguienteParteCodigo(codigo).catch(error => console.error('Error enviando parte del código:', error));
                }, 3000);
                temporizadoresCodigos.set(codigo.id, timer);
            }
        } catch (error) {
            console.error('No se pudo enviar una parte del código:', error);
            codigo.estado = 'error';
            guardarCodigos();
            temporizadoresCodigos.delete(codigo.id);
        }
    }

    async function iniciarCodigo(codigo) {
        if (!codigo || codigo.estado !== 'pendiente') return false;

        const guild = await client.guilds.fetch(codigo.guildId).catch(() => null);
        const canal = guild ? await guild.channels.fetch(codigo.canalId).catch(() => null) : null;
        if (!canal || !canal.isTextBased() || !canal.permissionOverwrites) {
            throw new Error('No se encontró el canal del código o no se pueden modificar sus permisos.');
        }

        // Abre el canal para que @everyone pueda participar al comenzar el código.
        await canal.permissionOverwrites.edit(codigo.guildId, {
            SendMessages: true,
            AddReactions: true
        }, { reason: 'Inicio de un nuevo código; canal abierto para participantes.' });

        codigo.estado = 'activo';
        codigo.iniciadoEn = Date.now();
        codigo.indice = 0;
        codigo.mensajesBot = [];
        guardarCodigos();
        await enviarSiguienteParteCodigo(codigo);
        return codigo.estado === 'activo';
    }

    async function finalizarCodigoConGanador(codigo, mensajeGanador) {
        if (!codigo || codigo.estado !== 'activo') return false;
        codigo.estado = 'ganado';
        codigo.ganadorId = mensajeGanador.author.id;
        codigo.ganadorMensajeId = mensajeGanador.id;
        codigo.ganadoEn = Date.now();
        const timer = temporizadoresCodigos.get(codigo.id);
        if (timer) clearTimeout(timer);
        temporizadoresCodigos.delete(codigo.id);
        guardarCodigos();

        const canal = mensajeGanador.channel;
        // Cierra el canal para @everyone, sin borrar el canal ni quitar acceso al staff.
        await canal.permissionOverwrites.edit(codigo.guildId, {
            SendMessages: false,
            AddReactions: false
        }, { reason: 'Código completado; canal bloqueado automáticamente.' }).catch(error => {
            console.error('No se pudo bloquear el canal del código:', error);
        });

        // Se conservan los mensajes del bot y el mensaje ganador. El resto de mensajes
        // publicados desde el inicio del código se eliminan en lotes de hasta 100.
        const inicio = Number(codigo.iniciadoEn || 0);
        let antesDe = undefined;
        let continuar = true;
        while (continuar) {
            const lote = await canal.messages.fetch({ limit: 100, ...(antesDe ? { before: antesDe } : {}) }).catch(() => null);
            if (!lote || lote.size === 0) break;
            const mensajesEliminar = lote.filter(m =>
                m.createdTimestamp >= inicio &&
                !m.author.bot &&
                m.id !== mensajeGanador.id
            );
            if (mensajesEliminar.size === 1) {
                await mensajesEliminar.first().delete().catch(error => {
                    console.error('No se pudo eliminar un mensaje del código:', error);
                });
            } else if (mensajesEliminar.size > 1) {
                await canal.bulkDelete(mensajesEliminar, true).catch(error => {
                    console.error('No se pudieron limpiar todos los mensajes del código:', error);
                });
            }
            const masAntiguo = lote.last();
            if (!masAntiguo || masAntiguo.createdTimestamp < inicio || lote.size < 100) continuar = false;
            else antesDe = masAntiguo.id;
        }

        guardarCodigos();
        await canal.send(`🏆 <@${mensajeGanador.author.id}> encontró el código primero. ¡Ganador!`).catch(() => null);
        return true;
    }

    async function reanudarCodigosActivos() {
        for (const codigo of codigos) {
            if (codigo.estado !== 'activo' || codigo.indice >= codigo.palabras.length) continue;
            const transcurrido = Date.now() - Number(codigo.ultimoEnvioEn || codigo.iniciadoEn || Date.now());
            const espera = Math.max(0, 3000 - transcurrido);
            const timer = setTimeout(() => {
                enviarSiguienteParteCodigo(codigo).catch(error => console.error('Error reanudando código:', error));
            }, espera);
            temporizadoresCodigos.set(codigo.id, timer);
        }
    }
    function filaPanelSorteo(s) {
        return new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`sorteo:reclamado:${s.id}`).setLabel('Reclamado').setStyle(3),
            new ButtonBuilder().setCustomId(`sorteo:reroll:${s.id}`).setLabel('Reroll').setStyle(2),
            new ButtonBuilder().setCustomId(`sorteo:cancelar:${s.id}`).setLabel('Cancelar sorteo').setStyle(4)
        );
    }
    async function finalizarSorteo(s, reroll = false) {
        if (!s || s.estado === 'cancelado') return;
        const guild = await client.guilds.fetch(s.guildId).catch(() => null);
        const canal = guild ? await guild.channels.fetch(s.canalId).catch(() => null) : null;
        if (!guild || !canal || !canal.isTextBased()) return;
        if (s.timer) { clearTimeout(s.timer); s.timer = null; }
    
        const anteriores = Array.isArray(s.ganadoresAnteriores) ? s.ganadoresAnteriores : [];
        const elegibles = s.participantes.filter(id => !anteriores.includes(id));
        if (!elegibles.length) {
            s.estado = 'finalizado';
            s.ganadorId = null;
            guardarSorteos();
            await canal.send(`🎉 El sorteo **${s.titulo}** terminó, pero no quedan participantes elegibles para otro ganador.`);
        } else {
            const ganadorId = elegibles[Math.floor(Math.random() * elegibles.length)];
            s.ganadorId = ganadorId;
            s.ganadoresAnteriores = [...anteriores, ganadorId];
            s.estado = 'finalizado';
            guardarSorteos();
    
            const resultado = new EmbedBuilder()
                .setColor(0xB30609)
                .setTitle('🏆 ¡Sorteo finalizado!')
                .setDescription(`¡Felicidades <@${ganadorId}>! Has ganado **${s.titulo}**.\n\nEscribe **claim** en este canal para reclamar tu premio.`)
                .setTimestamp();
            if (s.imagen) resultado.setImage(s.imagen);
            await canal.send({ content: `<@${ganadorId}>`, embeds: [resultado], allowedMentions: { users: [ganadorId] } });
    
            const ganador = await client.users.fetch(ganadorId).catch(() => null);
            if (ganador) {
                const dm = new EmbedBuilder()
                    .setColor(0xB30609)
                    .setTitle('🎉 ¡Felicitaciones!')
                    .setDescription(`¡Enhorabuena! Has ganado el sorteo **${s.titulo}** en **${guild.name}**.\n\nDirígete a <#${s.canalId}> y escribe **claim** para reclamar tu premio.`)
                    .setImage(GIF_NUEVO)
                    .setFooter({ text: 'The Galactics Bot' });
                await ganador.send({ embeds: [dm] }).catch(() => null);
            }
        }
    
        // El panel se envía inmediatamente al organizador por DM al terminar.
        const host = await client.users.fetch(s.creadorId).catch(() => null);
        if (host) {
            const panel = new EmbedBuilder()
                .setColor(0xB30609)
                .setTitle('Panel de sorteo')
                .setDescription(s.ganadorId
                    ? `<@${s.ganadorId}> ha ganado **${s.titulo}**.\nGestiona el resultado con los botones.`
                    : `El sorteo **${s.titulo}** terminó sin ganador disponible.`);
            await host.send({ embeds: [panel], components: [filaPanelSorteo(s)] }).catch(() => null);
        }
    
        if (s.contador && !s.contadorEnviado) {
            s.contadorEnviado = true;
            guardarSorteos();
            // El contador siempre se publica en el canal general configurado,
            // nunca en el canal donde se publicó el sorteo.
            const canalGeneral = await guild.channels.fetch('1498090090386161765').catch(() => null);
            if (!canalGeneral || !canalGeneral.isTextBased() || !canalGeneral.send) {
                console.error('No se pudo encontrar o enviar al canal general 1498090090386161765. Revisa que el bot tenga acceso y permisos.');
            }
            if (canalGeneral && canalGeneral.isTextBased() && canalGeneral.send) {
                // Publica diez mensajes independientes: solo el número, uno por segundo.
                for (let i = 1; i <= 10; i++) {
                    await canalGeneral.send(String(i)).catch(err => {
                        console.error(`No se pudo enviar el número ${i} del contador al canal general:`, err);
                        return null;
                    });
                    if (i < 10) await new Promise(resolve => setTimeout(resolve, 1000));
                }
            }
        }
    }
    function programarSorteo(s) {
        if (!s || s.estado !== 'activo') return;
        if (s.timer) clearTimeout(s.timer);
    
        const termina = Number(s.termina);
        if (!Number.isFinite(termina)) {
            console.error(`El sorteo ${s.id} tiene una fecha de finalización inválida:`, s.termina);
            return;
        }
    
        const restante = termina - Date.now();
        if (restante <= 0) {
            s.timer = setTimeout(() => {
                if (s.estado === 'activo' && Number(s.termina) <= Date.now()) {
                    finalizarSorteo(s).catch(err => console.error('Error finalizando sorteo:', err));
                }
            }, 0);
            return;
        }
    
        // Node.js no admite temporizadores mayores a 2^31-1 ms (~24,8 días).
        // Para sorteos largos, se programa por tramos y se vuelve a comprobar la fecha real.
        const MAX_TIMEOUT = 2147483647;
        const espera = Math.min(restante, MAX_TIMEOUT);
        s.timer = setTimeout(() => {
            if (s.estado !== 'activo') return;
            if (Number(s.termina) <= Date.now()) {
                finalizarSorteo(s).catch(err => console.error('Error finalizando sorteo:', err));
            } else {
                programarSorteo(s);
            }
        }, espera);
    }
    
    
    
    const app = express();
    
    app.get('/', (req, res) => {
        res.send('🤖 Bot Middleman & Soporte - Activo 24/7');
    });
    
    app.listen(process.env.PORT || 3000, () => {
        console.log('🌐 Servidor Express iniciado.');
    });
    
    const client = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.MessageContent
        ],
        partials: [
            Partials.Message,
            Partials.Channel,
            Partials.User
        ]
    });
    
    // ============================================================
    // EMOJIS DE MUTACIONES
    // ============================================================
    
    const emojisCache = new Map();
    
    const EMOJIS_VARIANTES = {
        Normal: '1550522090950627398',
        Oro: '1550522057878540400',
        Diamante: '1550522010730365029',
        Rainbow: '1550521972461670490',
        Eclipse: '1556077350767173692',
        Hacker: '1577054957323030729',
        Crystal: '1550521934612009131',
        Phantom: '1550521898016964670',
        Cyber: '1550521857449656430',
        Divino: '1550520520087445695',
        Cursed: '1550521786247020574',
        Radioactivo: '1550521756706410506',
        'Yin Yang': '1550521727040233695',
        Galaxy: '1550521693926199317',
        Lava: '1550521638808854618',
        Candy: '1550521666684068030',
        Bloodroot: '1550521604302311534'
    };
    
    // ============================================================
    // BRAINROTS
    // ============================================================
    
    const BRAINROTS = {
    
        'Burguro and Fryuro': {
            imagen:
                'https://user64388.na.imgto.link/public/20261130/ac6c2fc8ca903b1c20a83141-burguro.avif',
    
            valores: {
                Normal: '800 - 1K CLP',
                Oro: '950 - 1150 CLP',
                Diamante: '1150 - 1.3K CLP',
                Rainbow: '1.5K - 1.6K CLP',
                Eclipse: '2K - 2.2K CLP',
                Crystal: '1.8K CLP',
                Phantom: '1.8K CLP',
                Cyber: '1.7K CLP',
                Divino: '1.8K CLP',
                Cursed: '1.8K CLP',
                Radioactivo: '1.8K CLP',
                'Yin Yang': '1.7K CLP',
                Galaxy: '1.7K CLP',
                Lava: '1.5K CLP',
                Candy: '1.5K CLP',
                Bloodroot: '2.2K - 2.4K CLP'
            }
        },
    
        'Capitano Moby': {
            imagen:
                'https://user64388.na.imgto.link/public/20261130/47a4cea1c2d02e0f72c828e2-capitanomoby.avif',
    
            valores: {
                Normal: '800 - 1K CLP',
                Oro: '950 - 1150 CLP',
                Diamante: '1150 - 1.3K CLP',
                Rainbow: '1.5K - 1.6K CLP',
                Eclipse: '2K - 2.2K CLP',
                Crystal: '1.8K CLP',
                Phantom: '1.8K CLP',
                Cyber: '1.7K CLP',
                Divino: '1.8K CLP',
                Cursed: '1.8K CLP',
                Radioactivo: '1.8K CLP',
                'Yin Yang': '1.7K CLP',
                Galaxy: '1.7K CLP',
                Lava: '1.5K CLP',
                Candy: '1.5K CLP',
                Bloodroot: '2.2K - 2.4K CLP'
            }
        },
    
        'Cash or Card': {
            imagen:
                'https://user64388.na.imgto.link/public/20261130/2efc77f1fec0d62a0a343ad2-cashorcard.avif',
    
            valores: {
                Normal: '400 CLP',
                Oro: '500 CLP',
                Diamante: '550 CLP',
                Rainbow: '1k CLP',
                Eclipse: '1.6k-2k CLP',
                Crystal: '1.5K CLP',
                Phantom: '1.5K CLP',
                Cyber: '1.4K CLP',
                Divino: '1.4K CLP',
                Cursed: '1.4K CLP',
                Radioactivo: '1.4K CLP',
                'Yin Yang': '1.4K CLP',
                Galaxy: '1.4K CLP',
                Lava: '1.2K CLP',
                Candy: '1.1K CLP',
                Bloodroot: '1.7K CLP'
            }
        },
    
        'Cerberus': {
            imagen: 'https://user64388.na.imgto.link/public/20261130/f8a9e4dbb3c97b7ed880e528-cerberus.avif',
    
            valores: {
                Normal: '1.5K CLP',
                Oro: '1.6K CLP',
                Diamante: '1.8K CLP',
                Rainbow: '2.8K - 3K CLP',
                Eclipse: '4.6K CLP',
                Crystal: '4.4K CLP',
                Phantom: '4.4K CLP',
                Cyber: '4.3K CLP',
                Divino: '4.2K CLP',
                Cursed: '4.2K CLP',
                Radioactivo: '4K CLP',
                'Yin Yang': '4K CLP',
                Galaxy: '4K CLP',
                Lava: '3.7K CLP',
                Candy: '3.7K CLP',
                Bloodroot: '4.5K CLP'
            }
        },
    
        'Cooki and milki': {
            imagen:
                'https://user64388.na.imgto.link/public/20261130/c2bca2e70601d103d87a3c09-cookieandmilki.avif',
    
            valores: {
                Normal: '1.5k CLP',
                Oro: '1.6k CLP',
                Diamante: '1.8K CLP',
                Rainbow: '2.4K CLP',
                Eclipse: 'NO HAY EXISTENCIAS',
                Crystal: 'NO HAY EXISTENCIAS',
                Phantom: 'NO HAY EXISTENCIAS',
                Cyber: 'NO HAY EXISTENCIAS',
                Divino: '6K CLP',
                Cursed: '6K CLP',
                Radioactivo: '3.5K CLP',
                'Yin Yang': '3.5k CLP',
                Galaxy: '4K CLP',
                Lava: '3.3K CLP',
                Candy: '3.3K CLP',
                Bloodroot: '4.5K CLP'
            }
        },
    
        'Dragon Cannelloni': {
            imagen:
                'https://user64388.na.imgto.link/public/20261130/14f1795ca2099830353d63ac-dragoncannelloni.avif',
    
            valores: {
                Normal: '9k',
                Oro: '9.3k',
                Diamante: '9.5k',
                Rainbow: '14K CLP',
                Eclipse: '26-29K CLP',
                Crystal: '18K - 20K CLP',
                Phantom: '18K - 20K CLP',
                Cyber: '18.5K - 19.5K CLP',
                Divino: '18K - 18.5K CLP',
                Cursed: '18K - 18.5K CLP',
                Radioactivo: '17.5K - 18K CLP',
                'Yin Yang': '18K CLP',
                Galaxy: '18K CLP',
                Lava: '14.5K CLP',
                Candy: '14.5 CLP',
                Bloodroot: '19K CLP'
            }
        },
    
        'Festive 67': {
            imagen:
                'https://user64388.na.imgto.link/public/20261130/4044d9069730f5e183dc28ec-festive67.avif',
    
            valores: {
                Normal: '800 CLP',
                Oro: 'NO EXISTE',
                Diamante: 'NO EXISTE',
                Rainbow: 'NO EXISTE',
                Eclipse: 'NO EXISTE',
                Crystal: 'NO EXISTE',
                Phantom: 'NO EXISTE',
                Cyber: 'NO EXISTE',
                Divino: 'NO EXISTE',
                Cursed: 'NO EXISTE',
                Radioactivo: 'NO EXISTE',
                'Yin Yang': 'NO EXISTE',
                Galaxy: 'NO EXISTE',
                Lava: 'NO EXISTE',
                Candy: 'NO EXISTE',
                Bloodroot: 'NO EXISTE'
            }
        },
    
        'Garama and Madungdung': {
            imagen:
                'https://user64388.na.imgto.link/public/20261130/6b88024eac4bb4d0f987f3a1-garamaandmadundung.avif',
    
            valores: {
                Normal: '500 CLP',
                Oro: '550 CLP',
                Diamante: '600 CLP',
                Rainbow: '1.5K CLP',
                Eclipse: '2.5K - 3K CLP',
                Crystal: '2.4K - 2.6K CLP',
                Phantom: '2.2K CLP',
                Cyber: '2.2K CLP',
                Divino: '2.2K CLP',
                Cursed: '2.2K CLP',
                Radioactivo: '2.1K CLP',
                'Yin Yang': '2.1k',
                Galaxy: '2K CLP',
                Lava: '1.5K CLP',
                Candy: '1.5K CLP',
                Bloodroot: '2.6K CLP'
            }
        },
    
        'La secret combinación': {
            imagen:
                'https://cdn.phototourl.com/free/2026-09-19-ad906f1d-da8e-4b4a-bd3b-e1696bd39c3d.jpg',
    
            valores: {
                Normal: '500 CLP',
                Oro: '600 CLP',
                Diamante: '700K CLP',
                Rainbow: '1K CLP',
                Eclipse: '2K CLP',
                Crystal: '1.5K CLP',
                Phantom: '1.3K CLP',
                Cyber: '1.3K CLP',
                Divino: '1.3K CLP',
                Cursed: '1.2K CLP',
                Radioactivo: '1.2K CLP',
                'Yin Yang': '1.2K CLP',
                Galaxy: '1.2K CLP',
                Lava: '1K CLP',
                Candy: '1K CLP',
                Bloodroot: '1.5k CLP'
            }
        }
    };
    
    // Hacker hereda los precios anteriores de Eclipse.
    // Eclipse queda exactamente al mismo precio que Crystal.
    function sumarCLPAlPrecio(texto, incremento = 50) {
        if (typeof texto !== 'string' || /NO EXISTE|NO HAY EXISTENCIAS|Precio no especificado/i.test(texto)) return texto;
        return texto.replace(/(\d+(?:\.\d+)?)(K)?/gi, (_match, numero, sufijo) => {
            const valor = Number(numero) * (sufijo ? 1000 : 1) + incremento;
            if (valor >= 1000) {
                const miles = valor / 1000;
                return (Number.isInteger(miles) ? String(miles) : miles.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')) + 'K';
            }
            return String(valor);
        });
    }

    for (const brainrot of Object.values(BRAINROTS)) {
        const precioEclipseAnterior = brainrot.valores.Eclipse ?? 'NO EXISTE';
        const precioCrystal = brainrot.valores.Crystal ?? 'NO EXISTE';
        brainrot.valores.Hacker = precioEclipseAnterior;
        brainrot.valores.Eclipse = precioCrystal;
    }

    // ============================================================
    // ORDEN DE BRAINROTS
    // ============================================================
    
    const NOMBRES_BRAINROTS = [
        'Burguro and Fryuro',
        'Capitano Moby',
        'Cash or Card',
        'Cerberus',
        'Cooki and milki',
        'Dragon Cannelloni',
        'Festive 67',
        'Garama and Madungdung',
        'La secret combinación'
    ];
    
    // ============================================================
    // ORDEN DE MUTACIONES
    // ============================================================
    
    const VARIANTES = [
        'Normal',
        'Oro',
        'Diamante',
        'Rainbow',
        'Hacker',
        'Eclipse',
        'Crystal',
        'Phantom',
        'Cyber',
        'Divino',
        'Cursed',
        'Radioactivo',
        'Yin Yang',
        'Galaxy',
        'Lava',
        'Candy',
        'Bloodroot'
    ];
    
    // ============================================================
    // CONVERSIÓN CLP -> USD
    // ============================================================
    
    function convertirPrecioUSD(texto) {
    
        if (
            texto === 'NO EXISTE' ||
            texto === 'NO HAY EXISTENCIAS' ||
            texto === 'Precio no especificado'
        ) {
            return texto;
        }
    
        return texto.replace(
            /(\d+(?:\.\d+)?)(K)?/gi,
            (match, numero, k) => {
    
                let valor =
                    Number(numero);
    
                if (k) {
                    valor *= 1000;
                }
    
                const usd =
                    valor / CLP_POR_USD;
    
                if (usd >= 1000) {
                    return `$${(usd / 1000).toFixed(1)}K`;
                }
    
                if (usd >= 100) {
                    return `$${Math.round(usd)}`;
                }
    
                return `$${usd.toFixed(2)}`;
            }
        );
    }
    
    // ============================================================
    // CARGAR EMOJIS
    // ============================================================
    
    async function cargarEmojisBrainrot() {
    
        for (
            const guild of client.guilds.cache.values()
        ) {
    
            try {
    
                const emojis =
                    await guild.emojis.fetch();
    
                for (
                    const emoji of emojis.values()
                ) {
    
                    emojisCache.set(
                        emoji.id,
                        emoji
                    );
                }
    
                console.log(
                    `Emojis cargados de ${guild.name}: ${emojis.size}`
                );
    
            } catch (error) {
    
                console.error(
                    `No se pudieron cargar los emojis de ${guild.name}:`,
                    error.message
                );
            }
        }
    }
    
    function obtenerEmoji(nombre) {
    
        const id =
            EMOJIS_VARIANTES[nombre];
    
        if (!id) {
            return '';
        }
    
        const emoji =
            emojisCache.get(id);
    
        if (emoji) {
            return `<:${emoji.name}:${emoji.id}>`;
        }
    
        return `<:emoji:${id}>`;
    }
    
    // ============================================================
    // ARCHIVOS DEL BRAINROT
    // ============================================================
    
    function obtenerArchivosBrainrot(nombre) {
    
        if (
            nombre === 'Cerberus' &&
            fs.existsSync(CERBERUS_PATH)
        ) {
    
            return [
                new AttachmentBuilder(
                    CERBERUS_PATH,
                    {
                        name: 'cerberus.png'
                    }
                )
            ];
        }
    
        return [];
    }
    
    
    // ============================================================
    // PANEL PRINCIPAL DE REGLAS
    // ============================================================
    
    function crearMenuReglasEmbed(color = 0x5865F2) {
    
        return new EmbedBuilder()
            .setColor(0xB30609)
    
            .setTitle(
                'Reglamento del servidor'
            )
    
            .setDescription(
                'Bienvenido al reglamento del servidor.\n\n' +
                'Selecciona en el menú la categoría de reglas que quieres consultar.\n\n' +
                '**Importante:** al seleccionar una opción, se abrirá un panel privado que solamente tú podrás ver.'
            )
    
            .setImage(
                GIF_REGLAS
            )
    
            .setFooter({
                text:
                    'Selecciona una categoría para comenzar.'
            });
    }
    
    // ============================================================
    // REGLAS GENERALES
    // ============================================================
    
    function crearReglasGeneralesEmbed(color = 0x5865F2) {
    
        return new EmbedBuilder()
            .setColor(0xB30609)
    
            .setTitle(
                'Reglas en General'
            )
    
            .setDescription(`
    **1. Respeto mutuo entre los miembros**
    - No insultarse.
    - No burlarse de alguien.
    - No sacar cosas personales.
    - No sacar a relucir ni utilizar asuntos personales de otras personas.
    - No involucrar ni mencionar a familiares ajenos con intención de molestar, provocar o generar conflictos.
    
    **2. Hostigamiento o bromas**
    - No molestar excesivamente con la misma broma.
    - No hostigar a alguien para hacer algo.
    - No pasarse del límite con alguna broma o llevarla a mayores.
    - Si alguien pide que dejen de molestarlo, se debe respetar.
    
    **3. No generar conflictos**
    - Evitar crear conflictos innecesarios.
    - Resolver respetuosamente o acudir a staff/ticket.
    - No continuar una discusión solamente para provocar.
    - Las diferencias entre miembros no deben afectar al resto de la comunidad.
    
    **4. Contenido inapropiado**
    - Está prohibido mostrar o consumir contenido +18, ya que hay menores en el servidor.
    - No mostrar contenido brutal, real o ficticio, como asesinatos, violaciones o contenido sangriento.
    - No enviar contenido incómodo o acosador.
    - No compartir contenido ilegal.
    
    **5. Publicidad y enlaces**
    - No publicitar otros servidores, redes sociales, canales o proyectos sin autorización del staff.
    - No enviar enlaces sospechosos.
    - No enviar un enlace sin saber qué contiene o qué hace.
    
    **6. Respeto al staff**
    - Respetar las decisiones del staff en votaciones, anuncios y situaciones de moderación.
    - Si no estás de acuerdo con una sanción, puedes hablar con el staff.
    - No acosar, insultar ni provocar al staff por una sanción.
    
    **7. Trampas, estafas o engaños**
    - No engañar, estafar ni hacer trampas contra miembros u otras personas.
    - Realizar transacciones con precaución; se puede utilizar un Middleman.
    - Reportar inmediatamente las estafas o acciones prohibidas aportando pruebas.
    
    **8. Sentido común**
    - No todo comportamiento negativo tiene que estar escrito explícitamente.
    - El staff puede intervenir cuando una acción perjudique a la comunidad.
    - Piensa antes de actuar.
    
    **9. Sanciones**
    Las sanciones pueden incluir:
    - Advertencia.
    - Eliminación de mensajes.
    - Restricción temporal de canales.
    - Timeout.
    - Kick.
    - Ban temporal o permanente.
    
    La gravedad y duración de una sanción dependerá de la situación y de la decisión de moderación.
    
    **Importante:**
    Estas reglas existen para mantener una comunidad tranquila, segura y respetuosa, no para limitar innecesariamente a los miembros.
    
    Al permanecer en el servidor se entiende que conoces y respetas estas reglas.
            `)
    
            .setImage(
                GIF_REGLAS
            )
    
            .setFooter({
                text:
                    'Panel privado de reglas generales'
            });
    }
    
    // ============================================================
    // REGLAS MIDDLEMAN
    // ============================================================
    
    function crearReglasMiddlemanEmbed(color = 0x5865F2) {
    
        return new EmbedBuilder()
            .setColor(0xB30609)
    
            .setTitle(
                'Reglas Middleman'
            )
    
            .setDescription(`
    **1. Evitar estafas y acudir a algo más confiable**
    - Utiliza Middleman para ventas o compras.
    - Solicita un Middleman para PVP o apuestas.
    
    **2. Pagar al Middleman por la duración del ticket**
    - El Middleman recibe una recompensa por el tiempo y trabajo realizado.
    - Después de 5-10 minutos, corresponde una recompensa por el tiempo empleado.
    - La recompensa debe entregarse de buena voluntad.
    - Si se trata de un PVP y el Middleman debe esperar durante mucho tiempo, debe recibir un pago.
    
    **3. Respeto al Middleman**
    - Respeta al Middleman, ya que hace que las ventas, compras, PVP y apuestas sean más confiables.
    - No insultar al Middleman si tarda en atender o menospreciar su trabajo.
    
    **4. Tickets Middleman**
    - Crea un ticket cuando necesites una solicitud seria de Middleman.
    - No crear tickets para molestar, trolear o jugar.
    
    **5. Entrega de objetos**
    - El vendedor entrega el objeto vendido al Middleman para que lo mantenga mientras el comprador paga la cantidad acordada.
    - En cuentas de juegos o aplicaciones, el Middleman mantiene el dinero mientras el vendedor transfiere la cuenta y cambia el correo, contraseña y correo de recuperación. Una vez realizados todos los cambios, el vendedor recibe el pago.
            `)
    
            .setImage(
                GIF_REGLAS
            )
    
            .setFooter({
                text:
                    'Panel privado de reglas Middleman'
            });
    }
    
    
    function crearReglasSancionesEmbed(color = 0x5865F2) {
        return new EmbedBuilder()
            .setColor(0xB30609)
            .setTitle('Reglas de sanciones')
            .setDescription(`
    **1. Pruebas y contexto**
    - Toda sanción debe basarse en pruebas verificables y en el contexto completo de lo ocurrido.
    - Antes de decidir, el staff debe revisar la conversación y los mensajes relevantes, no solo una captura aislada.
    
    **2. Imparcialidad**
    - Está prohibido sancionar por venganza, favoritismo o conflictos personales.
    - El staff debe actuar con imparcialidad y explicar claramente el motivo de sus decisiones.
    
    **3. Analizar el conflicto**
    - No corresponde abrir un ticket para sancionar a alguien únicamente porque respondió después de que otra persona lo provocara.
    - Se debe distinguir entre quién inició el conflicto y cómo respondió cada participante. Esto no exime automáticamente a ninguna persona de responsabilidad.
    
    **4. Proporcionalidad**
    - Las sanciones deben ser proporcionales a la gravedad, las pruebas disponibles y los antecedentes relevantes.
    - Se debe priorizar la coherencia entre casos similares y prevenir futuros conflictos.
    
    **5. Denuncias y pruebas**
    - Las denuncias falsas, las pruebas manipuladas y las capturas editadas para engañar al staff pueden ser sancionables.
    - Aporta el contexto necesario y no ocultes mensajes relevantes.
    
    **6. Objetivo**
    - El sistema busca justicia, coherencia y prevención, no alimentar discusiones ni tomar partido por amistades.
            `)
            .setImage(GIF_REGLAS)
            .setFooter({ text: 'Panel privado de reglas de sanciones' });
    }
    
    // ============================================================
    // MENÚ PÚBLICO DE REGLAS
    // ============================================================
    
    function crearMenuReglas(colorHex = '5865F2') {
    
        return new StringSelectMenuBuilder()
    
            .setCustomId(
                `reglas_menu_publico_${colorHex}`
            )
    
            .setPlaceholder(
                'Selecciona una categoría'
            )
    
            .addOptions(
    
                new StringSelectMenuOptionBuilder()
                    .setLabel(
                        'Reglas en General'
                    )
                    .setDescription(
                        'Consulta las reglas generales del servidor.'
                    )
                    .setValue(
                        'general'
                    )
                    .setEmoji(
                        '📜'
                    ),
    
                new StringSelectMenuOptionBuilder()
                    .setLabel(
                        'Reglas Middleman'
                    )
                    .setDescription(
                        'Consulta las reglas para Middleman.'
                    )
                    .setValue(
                        'middleman'
                    )
                    .setEmoji(
                        '🤝'
                    ),
                new StringSelectMenuOptionBuilder()
                    .setLabel('Reglas de sanciones')
                    .setDescription('Consulta los criterios para aplicar sanciones.')
                    .setValue('sanciones')
                    .setEmoji('⚖️')
            );
    }
    
    // ============================================================
    // MENÚ PRIVADO DE REGLAS
    // ============================================================
    
    function crearMenuReglasPrivado(colorHex = '5865F2') {
    
        return new StringSelectMenuBuilder()
    
            .setCustomId(
                `reglas_privado_${colorHex}`
            )
    
            .setPlaceholder(
                'Cambiar categoría de reglas'
            )
    
            .addOptions(
    
                new StringSelectMenuOptionBuilder()
                    .setLabel(
                        'Reglas en General'
                    )
                    .setDescription(
                        'Ver las reglas generales.'
                    )
                    .setValue(
                        'general'
                    )
                    .setEmoji(
                        '📜'
                    ),
    
                new StringSelectMenuOptionBuilder()
                    .setLabel(
                        'Reglas Middleman'
                    )
                    .setDescription(
                        'Ver las reglas Middleman.'
                    )
                    .setValue(
                        'middleman'
                    )
                    .setEmoji(
                        '🤝'
                    ),
                new StringSelectMenuOptionBuilder()
                    .setLabel('Reglas de sanciones')
                    .setDescription('Consulta los criterios para aplicar sanciones.')
                    .setValue('sanciones')
                    .setEmoji('⚖️')
            );
    }
    
    
    // ============================================================
    // MENÚ DE MONEDA
    // ============================================================
    
    function crearMenuMoneda(userId) {
    
        return new StringSelectMenuBuilder()
    
            .setCustomId(
                `brainrot_currency_${userId}`
            )
    
            .setPlaceholder(
                'Selecciona una moneda'
            )
    
            .addOptions(
    
                new StringSelectMenuOptionBuilder()
                    .setLabel(
                        'Pesos chilenos (CLP)'
                    )
                    .setDescription(
                        'Ver los precios en pesos chilenos.'
                    )
                    .setValue(
                        'CLP'
                    ),
    
                new StringSelectMenuOptionBuilder()
                    .setLabel(
                        'Dólares (USD)'
                    )
                    .setDescription(
                        'Ver los precios convertidos a dólares.'
                    )
                    .setValue(
                        'USD'
                    )
            );
    }
    
    // ============================================================
    // MENÚ DE BRAINROTS
    // ============================================================
    
    function crearMenuBrainrots(
        userId,
        moneda
    ) {
    
        return new StringSelectMenuBuilder()
    
            .setCustomId(
                `brainrot_select_${userId}_${moneda}`
            )
    
            .setPlaceholder(
                'Selecciona un brainrot'
            )
    
            .addOptions(
    
                NOMBRES_BRAINROTS.map(
                    nombre =>
                        new StringSelectMenuOptionBuilder()
                            .setLabel(nombre)
                            .setValue(nombre)
                )
            );
    }
    
    // ============================================================
    // EMBED BRAINROT
    // ============================================================
    
    function crearEmbedBrainrot(
        nombre,
        moneda
    ) {
        const claveBrainrot = Object.keys(BRAINROTS).find(
            clave => clave.normalize('NFKC').trim().toLocaleLowerCase('es-CL') ===
                String(nombre).normalize('NFKC').trim().toLocaleLowerCase('es-CL')
        );
        const brainrot = claveBrainrot ? BRAINROTS[claveBrainrot] : null;

        if (!brainrot) {
            return new EmbedBuilder()
                .setColor(0xB30609)
                .setTitle('Brainrot no encontrado')
                .setDescription('No se encontraron datos para ese brainrot.');
        }

        const embed = new EmbedBuilder()
            .setColor(0xB30609)
            .setTitle(claveBrainrot)
            .setFooter({ text: `Moneda: ${moneda}` });

        // Mostrar la imagen correspondiente al Brainrot; usar el GIF general solo como respaldo.
        embed.setImage(brainrot.imagen || GIF_NUEVO);

        let descripcion = '';

        for (const variante of VARIANTES) {
            let precio = brainrot.valores[variante] ?? 'NO EXISTE';

            if (moneda === 'USD') {
                precio = convertirPrecioUSD(precio);
            }

            const emoji = obtenerEmoji(variante);
            descripcion += `${emoji} **${variante}:** ${precio}\n`;
        }

        embed.setDescription(descripcion);
        return embed;
    }

    // ============================================================
    // IDS DE CANALES
    // ============================================================
    
    const CANAL_PANEL_MIDDLEMAN = '1498096496992845834';
    const CANAL_LOGS_ID = '1542284565714968586';
    const CANAL_RESENAS_ID = '1535036437865566348';
    
    // ============================================================
    // ROLES
    // ============================================================
    
    const ROLE_MIDDLEMAN_ID = '1499596482322501802';
    
    const ROLES_STAFF_IDS = [
        '1499596482322501802',
        '1517988091653259364',
        '1499595987411406998',
        '1499606642898112612',
        '1499597074642243686',
        '1498106196589154334'
    ];
    
    const ROLES_SOPORTE_IDS = [
        '1517988091653259364',
        '1499595987411406998',
        '1499606642898112612',
        '1499597074642243686',
        '1498106196589154334'
    ];
    
    // ============================================================
    // BASES DE DATOS
    // ============================================================
    
    const ticketsBD = new Map();
    const resenasBD = new Map();
    const ticketsReclamadosBD = new Map();

    const ticketsStaffReclamadosBD = new Map();
    const ARCHIVO_TICKETS_STAFF_RECLAMADOS = path.join(__dirname, 'tickets_staff_reclamados.json');

    function cargarTicketsStaffReclamados() {
        try {
            if (!fs.existsSync(ARCHIVO_TICKETS_STAFF_RECLAMADOS)) return;
            const guardados = JSON.parse(fs.readFileSync(ARCHIVO_TICKETS_STAFF_RECLAMADOS, 'utf8') || '{}');
            for (const [usuarioId, cantidad] of Object.entries(guardados)) {
                ticketsStaffReclamadosBD.set(usuarioId, Math.max(0, Number(cantidad) || 0));
            }
            console.log('✅ Estadísticas de tickets Staff cargadas.');
        } catch (error) {
            console.error('❌ No se pudieron cargar las estadísticas de tickets Staff:', error);
        }
    }

    function guardarTicketsStaffReclamados() {
        fs.writeFileSync(ARCHIVO_TICKETS_STAFF_RECLAMADOS, JSON.stringify(Object.fromEntries(ticketsStaffReclamadosBD.entries()), null, 2), 'utf8');
    }

    cargarTicketsStaffReclamados();


    // Contador histórico de tickets Middleman reclamados por usuario.
    const ARCHIVO_TICKETS_RECLAMADOS = path.join(__dirname, 'tickets_reclamados.json');

    function cargarTicketsReclamados() {
        try {
            if (!fs.existsSync(ARCHIVO_TICKETS_RECLAMADOS)) return;
            const guardados = JSON.parse(fs.readFileSync(ARCHIVO_TICKETS_RECLAMADOS, 'utf8') || '{}');
            for (const [usuarioId, cantidad] of Object.entries(guardados)) {
                ticketsReclamadosBD.set(usuarioId, Math.max(0, Number(cantidad) || 0));
            }
            console.log('✅ Estadísticas de tickets reclamados cargadas.');
        } catch (error) {
            console.error('❌ No se pudieron cargar las estadísticas de tickets reclamados:', error);
        }
    }

    function guardarTicketsReclamados() {
        fs.writeFileSync(ARCHIVO_TICKETS_RECLAMADOS, JSON.stringify(Object.fromEntries(ticketsReclamadosBD.entries()), null, 2), 'utf8');
    }

    cargarTicketsReclamados();

    // Las reseñas se guardan en un JSON junto al index.js para sobrevivir reinicios.
    const ARCHIVO_RESENAS = path.join(__dirname, 'resenas.json');
    
    function cargarResenas() {
        try {
            if (!fs.existsSync(ARCHIVO_RESENAS)) return;
            const contenido = fs.readFileSync(ARCHIVO_RESENAS, 'utf8');
            const guardadas = JSON.parse(contenido || '{}');
            for (const [usuarioId, reseñas] of Object.entries(guardadas)) {
                if (Array.isArray(reseñas)) resenasBD.set(usuarioId, reseñas);
            }
            console.log('✅ Reseñas cargadas desde resenas.json');
        } catch (error) {
            console.error('❌ No se pudieron cargar las reseñas:', error);
        }
    }
    
    function guardarResenas() {
        fs.writeFileSync(
            ARCHIVO_RESENAS,
            JSON.stringify(Object.fromEntries(resenasBD.entries()), null, 2),
            'utf8'
        );
    }
    
    cargarResenas();
    
    let contadorMiddleman = 1;
    let contadorSoporte = 1;
    
    // ============================================================
    // ESTILOS
    // ============================================================
    
    const BTN_STYLE = {
        PRIMARY: 1,
        SECONDARY: 2,
        SUCCESS: 3,
        DANGER: 4
    };
    
    // ============================================================
    // FECHA
    // ============================================================
    
    function formatearFecha(fecha) {
        const dia = String(fecha.getDate()).padStart(2, '0');
        const mes = String(fecha.getMonth() + 1).padStart(2, '0');
        const anio = String(fecha.getFullYear());
    
        const horas = String(fecha.getHours()).padStart(2, '0');
        const minutos = String(fecha.getMinutes()).padStart(2, '0');
    
        return dia + '/' + mes + '/' + anio + ' ' + horas + ':' + minutos;
    }
    
    // ============================================================
    // COMPROBAR STAFF
    // ============================================================
    
    function esStaff(member) {
        if (!member) return false;
    
        return (
            member.permissions.has(PermissionFlagsBits.Administrator) ||
            ROLES_STAFF_IDS.some(function(rolId) {
                return member.roles.cache.has(rolId);
            })
        );
    }
    
    // ============================================================
    // COMPROBAR STAFF SUPERIOR
    // ============================================================
    
    function esStaffSuperior(member) {
        if (!member) return false;
    
        return (
            member.permissions.has(PermissionFlagsBits.Administrator) ||
            ROLES_SOPORTE_IDS.some(function(rolId) {
                return member.roles.cache.has(rolId);
            })
        );
    }
    
    
    // ============================================================
    // MODERACIÓN: almacenamiento persistente y validaciones
    // ============================================================
    const crypto = require('crypto');
    const ARCHIVO_CASOS = path.join(__dirname, 'casos.json');
    const ARCHIVO_SANCIONES = path.join(__dirname, 'sanciones.json');
    const confirmacionesModeracion = new Map();
    let colaGuardadoModeracion = Promise.resolve();
    
    function leerJsonSeguro(archivo, valorInicial) {
        try {
            if (!fs.existsSync(archivo)) return valorInicial;
            const raw = fs.readFileSync(archivo, 'utf8');
            if (!raw.trim()) return valorInicial;
            return JSON.parse(raw);
        } catch (error) {
            console.error(`JSON inválido en ${path.basename(archivo)}. Se intentará preservar una copia de respaldo:`, error.message);
            try {
                const respaldo = `${archivo}.corrupto-${Date.now()}.bak`;
                fs.copyFileSync(archivo, respaldo, fs.constants.COPYFILE_EXCL);
                console.error(`Copia de respaldo creada: ${path.basename(respaldo)}`);
            } catch (backupError) {
                console.error('No se pudo crear el respaldo del JSON inválido:', backupError.message);
            }
            return valorInicial;
        }
    }
    let casosModeracion = leerJsonSeguro(ARCHIVO_CASOS, []);
    let advertenciasModeracion = leerJsonSeguro(ARCHIVO_SANCIONES, []);
    if (!Array.isArray(casosModeracion)) casosModeracion = [];
    if (!Array.isArray(advertenciasModeracion)) advertenciasModeracion = [];
    
    function guardarJsonAtomico(archivo, datos) {
        const temporal = `${archivo}.${process.pid}.${crypto.randomUUID()}.tmp`;
        fs.writeFileSync(temporal, JSON.stringify(datos, null, 2), { encoding: 'utf8', flag: 'wx' });
        fs.renameSync(temporal, archivo);
    }
    function persistirModeracion() {
        // Operación síncrona y atómica por archivo: no hay escrituras concurrentes que se pisen.
        guardarJsonAtomico(ARCHIVO_CASOS, casosModeracion);
        guardarJsonAtomico(ARCHIVO_SANCIONES, advertenciasModeracion);
    }
    function nuevoIdCaso() {
        let id;
        do { id = `C-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`; }
        while (casosModeracion.some(c => c.id === id) || advertenciasModeracion.some(c => c.id === id));
        return id;
    }
    function validarMotivo(motivo) {
        return typeof motivo === 'string' && motivo.trim().length >= 3 && motivo.trim().length <= 1000;
    }
    function parsearDuracion(texto) {
        const match = /^(\d+)\s*(m|min|minuto|minutos|h|hr|hora|horas|d|dia|dias|w|semana|semanas|y|a|ano|años)$/i.exec(String(texto || '').trim());
        if (!match) return null;
        const n = Number(match[1]);
        if (!Number.isSafeInteger(n) || n < 1) return null;
        const unidad = match[2].toLowerCase();
        const factor = /^(m|min|minuto|minutos)$/.test(unidad) ? 60000
            : /^(h|hr|hora|horas)$/.test(unidad) ? 3600000
            : /^(d|dia|dias)$/.test(unidad) ? 86400000
            : /^(w|semana|semanas)$/.test(unidad) ? 604800000
            : 31536000000;
        const ms = n * factor;
        return Number.isFinite(ms) ? ms : null;
    }
    function duracionLegible(ms) {
        if (!ms) return 'Permanente';
        const min = Math.round(ms / 60000);
        if (min % 525600 === 0) return `${min / 525600} año(s)`;
        if (min % 10080 === 0) return `${min / 10080} semana(s)`;
        if (min % 1440 === 0) return `${min / 1440} día(s)`;
        if (min % 60 === 0) return `${min / 60} hora(s)`;
        return `${min} minuto(s)`;
    }
    const ROLES_MODERACION_AUTORIZADOS = ['1499606642898112612', '1499597074642243686'];
    function tienePermisoModeracion(member) {
        return ROLES_MODERACION_AUTORIZADOS.some(id => member?.roles?.cache?.has(id));
    }
    function jerarquiaPermite(actor, objetivo, botMember) {
        if (!actor || !objetivo || !botMember) return false;
        if (actor.id === objetivo.id || objetivo.id === client.user.id) return false;
        if (actor.id === actor.guild.ownerId) return true;
        if (objetivo.id === actor.guild.ownerId) return false;
        if (actor.roles.highest.comparePositionTo(objetivo.roles.highest) <= 0) return false;
        if (botMember.roles.highest.comparePositionTo(objetivo.roles.highest) <= 0) return false;
        return true;
    }
    async function obtenerMiembro(interactionOrMessage, userId) {
        const guild = interactionOrMessage.guild;
        if (!guild) return null;
        return guild.members.fetch(userId).catch(() => null);
    }
    function embedCaso(caso) {
        return new EmbedBuilder()
            .setTitle(`Caso ${caso.id}`)
            .setColor(0xB30609)
            .addFields(
                { name: 'Usuario', value: `${caso.usuarioNombre || 'Desconocido'} (\`${caso.usuarioId}\`)`, inline: false },
                { name: 'Tipo', value: caso.tipo, inline: true },
                { name: 'Estado', value: caso.estado, inline: true },
                { name: 'Motivo', value: String(caso.motivo || 'Sin motivo').slice(0, 1024), inline: false },
                { name: 'Moderador', value: `${caso.moderadorNombre || 'Desconocido'} (\`${caso.moderadorId}\`)`, inline: false },
                { name: 'Creado', value: `<t:${Math.floor(new Date(caso.creadoEn).getTime()/1000)}:F>`, inline: true },
                { name: 'Duración', value: caso.duracionMs ? duracionLegible(caso.duracionMs) : 'No aplica / permanente', inline: true },
                { name: 'Expira', value: caso.expiraEn ? `<t:${Math.floor(new Date(caso.expiraEn).getTime()/1000)}:F>` : 'No aplica', inline: false },
                { name: 'Retirada', value: caso.retirada ? `Por <@${caso.retirada.moderadorId}> el <t:${Math.floor(new Date(caso.retirada.fecha).getTime()/1000)}:F>\nMotivo: ${caso.retirada.motivo}` : 'No retirada', inline: false }
            ).setTimestamp();
    }
    async function enviarLogModeracion(guild, caso, accion) {
        try {
            const canal = await guild.channels.fetch(CANAL_LOGS_ID).catch(() => null);
            if (canal && canal.isTextBased()) {
                await canal.send({ content: accion, embeds: [embedCaso(caso)], allowedMentions: { parse: [] } });
            }
        } catch (error) { console.error('No se pudo enviar el log de moderación:', error.message); }
    }
    async function aplicarCasoModeracion(guild, actorMember, targetUser, tipo, motivo, duracionMs = null) {
        if (!validarMotivo(motivo)) throw new Error('El motivo debe tener entre 3 y 1000 caracteres.');
        const objetivo = await guild.members.fetch(targetUser.id).catch(() => null);
        const botMember = await guild.members.fetchMe().catch(() => null);
        if (!objetivo) throw new Error('El usuario no está actualmente en el servidor.');
        if (!jerarquiaPermite(actorMember, objetivo, botMember)) throw new Error('La jerarquía no permite sancionar a ese usuario. No puedes sancionarte a ti mismo ni sancionar al dueño, a un superior o al bot.');
        const caso = {
            id: nuevoIdCaso(), guildId: guild.id, usuarioId: targetUser.id,
            usuarioNombre: targetUser.tag || targetUser.username, tipo, motivo: motivo.trim(),
            moderadorId: actorMember.id, moderadorNombre: actorMember.user.tag,
            creadoEn: new Date().toISOString(), duracionMs,
            expiraEn: duracionMs ? new Date(Date.now() + duracionMs).toISOString() : null,
            estado: 'activo', retirada: null, metodo: null
        };
        if (tipo === 'ban') {
            if (!botMember.permissions.has(PermissionFlagsBits.BanMembers)) throw new Error('El bot necesita el permiso Ban Members.');
            await objetivo.ban({ reason: `[${caso.id}] ${motivo.trim()}` });
            caso.metodo = 'ban';
        } else if (tipo === 'sancion' && duracionMs > 28 * 86400000) {
            if (!botMember.permissions.has(PermissionFlagsBits.BanMembers)) throw new Error('El bot necesita el permiso Ban Members para sanciones superiores a 28 días.');
            await objetivo.ban({ reason: `[${caso.id}] Sanción temporal: ${motivo.trim()}` });
            caso.metodo = 'ban_temporal';
        } else {
            if (!botMember.permissions.has(PermissionFlagsBits.ModerateMembers)) throw new Error('El bot necesita el permiso Moderate Members.');
            await objetivo.timeout(duracionMs, `[${caso.id}] ${motivo.trim()}`);
            caso.metodo = 'timeout';
        }
        casosModeracion.push(caso);
        persistirModeracion();
        await enviarLogModeracion(guild, caso, `Caso creado: ${tipo}`);
        return caso;
    }
    async function procesarVencimientosBan() {
        for (const caso of casosModeracion) {
            if (caso.estado !== 'activo' || caso.metodo !== 'ban_temporal' || !caso.expiraEn || Date.now() < new Date(caso.expiraEn).getTime()) continue;
            try {
                const guild = await client.guilds.fetch(caso.guildId);
                await guild.bans.remove(caso.usuarioId, `Expiró la sanción temporal ${caso.id}`);
                caso.estado = 'expirado';
                caso.expiradoEn = new Date().toISOString();
                persistirModeracion();
                await enviarLogModeracion(guild, caso, 'Baneo temporal expirado y retirado');
            } catch (error) {
                // Se mantiene activo para reintentar en la siguiente comprobación.
                console.error(`No se pudo retirar el ban temporal ${caso.id}:`, error.message);
            }
        }
    }
    function crearOpcionesUsuarioMotivo() {
        return [
            { name: 'usuario', description: 'Usuario objetivo', type: ApplicationCommandOptionType.User, required: true },
            { name: 'motivo', description: 'Motivo obligatorio', type: ApplicationCommandOptionType.String, required: true, max_length: 1000 }
        ];
    }
    function definicionesComandosModeracion() {
        return [
            { name: 'advertir', description: 'Registrar una advertencia', options: crearOpcionesUsuarioMotivo() },
            { name: 'sancion', description: 'Aplicar sanción temporal; requiere confirmación', options: [...crearOpcionesUsuarioMotivo(), { name: 'duracion', description: 'Ej.: 30m, 12h, 7d, 1y', type: ApplicationCommandOptionType.String, required: true }] },
            { name: 'historial', description: 'Consultar advertencias y sanciones de un usuario', options: [{ name: 'usuario', description: 'Usuario a consultar', type: ApplicationCommandOptionType.User, required: true }] },
            { name: 'kick', description: 'Expulsar a un usuario', options: crearOpcionesUsuarioMotivo() },
            { name: 'ban', description: 'Banear a un usuario; requiere confirmación', options: crearOpcionesUsuarioMotivo() },
            { name: 'timeout', description: 'Aplicar timeout de hasta 28 días', options: [...crearOpcionesUsuarioMotivo(), { name: 'duracion', description: 'Ej.: 10m, 3h, 7d, 28d', type: ApplicationCommandOptionType.String, required: true }] },
            { name: 'quitar_sancion', description: 'Retirar una sanción por ID de caso', options: [{ name: 'caso', description: 'ID del caso', type: ApplicationCommandOptionType.String, required: true }, { name: 'motivo', description: 'Motivo de retirada', type: ApplicationCommandOptionType.String, required: true, max_length: 1000 }] },
            { name: 'caso', description: 'Consultar un caso', options: [{ name: 'id', description: 'Identificador del caso', type: ApplicationCommandOptionType.String, required: true }] },
            { name: 'limpiar', description: 'Eliminar mensajes recientes', options: [{ name: 'cantidad', description: 'Cantidad entre 1 y 100', type: ApplicationCommandOptionType.Integer, required: true, min_value: 1, max_value: 100 }] },
        ];
    }
    async function ejecutarModeracion(nombre, datos, contexto, esSlash) {
        const { guild, user, member, channel } = contexto;
        const responder = async (payload) => {
            if (esSlash) {
                const resultado = (contexto.deferred || contexto.replied) ? await contexto.followUp(payload) : await contexto.reply(payload);
                if (payload.components && payload.components.some(row => row.components?.some(c => String(c.customId || '').startsWith('modconfirm:')))) {
                    setTimeout(async () => {
                        try {
                            const filas = payload.components.map(row => ActionRowBuilder.from(row).setComponents(
                                row.components.map(c => ButtonBuilder.from(c).setDisabled(true))
                            ));
                            await contexto.editReply({ components: filas, content: '⌛ La confirmación expiró. No se aplicó ninguna acción.' });
                        } catch (_) {}
                    }, 60000);
                }
                return resultado;
            }
            const sent = await channel.send(payload);
            if (payload.components && payload.components.some(row => row.components?.some(c => String(c.customId || '').startsWith('modconfirm:')))) {
                setTimeout(async () => {
                    try {
                        const filas = payload.components.map(row => ActionRowBuilder.from(row).setComponents(
                            row.components.map(c => ButtonBuilder.from(c).setDisabled(true))
                        ));
                        await sent.edit({ components: filas, content: '⌛ La confirmación expiró. No se aplicó ninguna acción.' });
                    } catch (_) {}
                }, 60000);
            }
            return sent;
        };
        if (!guild) return responder({ content: 'Este comando solo se puede usar dentro de un servidor.', ephemeral: esSlash });
        if (!tienePermisoModeracion(member)) return responder({ content: 'No tienes permiso para usar los comandos de moderación.', ephemeral: esSlash });
        if (nombre === 'comandos') {
            const sub = datos.subcomando;
            if (sub === 'staff') {
                if (!esStaff(member)) return responder({ content: '❌ Solo el staff autorizado puede ver esta ayuda.', ephemeral: esSlash });
                return responder({ embeds: [new EmbedBuilder().setTitle('Comandos del staff').setDescription('**Moderación**\n`/advertir` `.advertir` — advertencia\n`/sancion` `.sancion` — sanción temporal con confirmación\n`/historial` `.historial` — historial\n`/kick` `.kick` — expulsar\n`/ban` `.ban` — ban con confirmación\n`/timeout` `.timeout` — timeout\n`/quitar_sancion` `.quitar_sancion` — retirar caso\n`/caso` `.caso` — consultar caso\n`/limpiar` `.limpiar` — borrar 1–100 mensajes\n\n**Tickets:** `/panel_middleman`, `/panel_soporte`, `/añadir`, `/force_ticket`, `/registro`, `/reseñar`, `/reseñas`, `/repuntuaciones`').setImage(GIF_COMANDOS)], ephemeral: esSlash });
            }
            return responder({ embeds: [new EmbedBuilder().setTitle('Comandos generales').setDescription('`/reglas` — consultar reglas\n`/Value_brainrot` — consultar precios de Brainrots\n`/spin` — ruleta del perdón\n`/reseñas` — consultar reseñas cuando corresponda\n`/comandos general` — mostrar esta ayuda').setImage(GIF_COMANDOS)], ephemeral: esSlash });
        }
        const motivo = datos.motivo;
        if (['advertir','sancion','kick','ban','timeout'].includes(nombre) && !validarMotivo(motivo)) return responder({ content: '❌ El motivo es obligatorio y debe tener entre 3 y 1000 caracteres.', ephemeral: esSlash });
        if (nombre === 'advertir') {
            const objetivo = datos.usuario;
            if (objetivo.id === user.id || objetivo.id === client.user.id) return responder({ content: '❌ No puedes advertirte a ti mismo ni al bot.', ephemeral: esSlash });
            const caso = { id: nuevoIdCaso(), guildId: guild.id, usuarioId: objetivo.id, usuarioNombre: objetivo.tag || objetivo.username, tipo: 'advertencia', motivo: motivo.trim(), moderadorId: user.id, moderadorNombre: user.tag, creadoEn: new Date().toISOString(), duracionMs: null, expiraEn: null, estado: 'registrada', retirada: null };
            advertenciasModeracion.push(caso); casosModeracion.push(caso); persistirModeracion(); await enviarLogModeracion(guild, caso, 'Advertencia registrada');
            return responder({ content: `⚠️ Advertencia registrada para <@${objetivo.id}>. Caso: **${caso.id}**`, ephemeral: esSlash });
        }
        if (nombre === 'sancion' || nombre === 'timeout') {
            const ms = parsearDuracion(datos.duracion);
            if (!ms || ms < 60000 || (nombre === 'timeout' && ms > 28*86400000) || (nombre === 'sancion' && ms > 365*86400000)) return responder({ content: nombre === 'timeout' ? '❌ Duración inválida. Usa de 1 minuto a 28 días (ej.: 30m, 2h, 7d, 28d).' : '❌ Duración inválida. Usa de 1 minuto a 1 año (ej.: 30m, 12h, 7d, 1y).', ephemeral: esSlash });
            if (nombre === 'timeout') {
                try {
                    const caso = await aplicarCasoModeracion(guild, member, datos.usuario, 'timeout', motivo, ms);
                    return responder({ content: `✅ Timeout aplicado a <@${datos.usuario.id}>. Caso **${caso.id}**, duración ${duracionLegible(ms)}.`, ephemeral: esSlash });
                } catch (e) { return responder({ content: `❌ ${e.message}`, ephemeral: esSlash }); }
            }
            const token = crypto.randomUUID();
            const embed = new EmbedBuilder().setTitle('Confirmar sanción').setColor(0xB30609).setDescription(`**Usuario:** <@${datos.usuario.id}>\n**Motivo:** ${motivo.trim()}\n**Duración:** ${duracionLegible(ms)}`);
            confirmacionesModeracion.set(token, { actorId: user.id, guildId: guild.id, usuarioId: datos.usuario.id, tipo: 'sancion', motivo: motivo.trim(), duracionMs: ms, expira: Date.now()+60000, usado: false });
            const fila = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`modconfirm:${token}`).setLabel('Confirmar').setStyle(BTN_STYLE.DANGER),
                new ButtonBuilder().setCustomId(`modcancel:${token}`).setLabel('Cancelar').setStyle(BTN_STYLE.SECONDARY)
            );
            return responder({ embeds: [embed], components: [fila], ephemeral: esSlash });
        }
        if (nombre === 'ban') {
            const token = crypto.randomUUID();
            confirmacionesModeracion.set(token, { actorId: user.id, guildId: guild.id, usuarioId: datos.usuario.id, tipo: 'ban', motivo: motivo.trim(), duracionMs: null, expira: Date.now()+60000, usado: false });
            const fila = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`modconfirm:${token}`).setLabel('Confirmar').setStyle(BTN_STYLE.DANGER),
                new ButtonBuilder().setCustomId(`modcancel:${token}`).setLabel('Cancelar').setStyle(BTN_STYLE.SECONDARY)
            );
            return responder({ embeds: [new EmbedBuilder().setTitle('Confirmar ban').setColor(0xB30609).setDescription(`**Usuario:** <@${datos.usuario.id}>\n**Motivo:** ${motivo.trim()}\n**Duración:** Permanente`)], components: [fila], ephemeral: esSlash });
        }
        if (nombre === 'kick') {
            try {
                const objetivo = await guild.members.fetch(datos.usuario.id).catch(() => null);
                const botMember = await guild.members.fetchMe();
                if (!objetivo) throw new Error('El usuario no está actualmente en el servidor.');
                if (!jerarquiaPermite(member, objetivo, botMember)) throw new Error('La jerarquía no permite expulsar a ese usuario.');
                if (!botMember.permissions.has(PermissionFlagsBits.KickMembers)) throw new Error('El bot necesita el permiso Kick Members.');
                await objetivo.kick(motivo.trim());
                const caso = { id: nuevoIdCaso(), guildId:guild.id, usuarioId:datos.usuario.id, usuarioNombre:datos.usuario.tag || datos.usuario.username, tipo:'kick', motivo:motivo.trim(), moderadorId:user.id, moderadorNombre:user.tag, creadoEn:new Date().toISOString(), duracionMs:null, expiraEn:null, estado:'ejecutada', retirada:null };
                casosModeracion.push(caso); persistirModeracion(); await enviarLogModeracion(guild, caso, 'Usuario expulsado');
                return responder({ content: `👢 Usuario expulsado. Caso **${caso.id}**.`, ephemeral: esSlash });
            } catch(e) { return responder({ content: `❌ ${e.message}`, ephemeral: esSlash }); }
        }
        if (nombre === 'historial') {
            const objetivo = datos.usuario;
            const encontrados = casosModeracion.filter(c => c.guildId === guild.id && c.usuarioId === objetivo.id);
            if (!encontrados.length) return responder({ content: `No hay advertencias ni sanciones registradas para <@${objetivo.id}>.`, ephemeral: esSlash });
            const desc = encontrados.slice(-15).reverse().map(c => `**${c.id}** · ${c.tipo} · ${c.estado}\nMotivo: ${c.motivo}\nModerador: <@${c.moderadorId}> · <t:${Math.floor(new Date(c.creadoEn).getTime()/1000)}:f>\nDuración: ${c.duracionMs ? duracionLegible(c.duracionMs) : 'No aplica'}${c.expiraEn ? ` · Expira <t:${Math.floor(new Date(c.expiraEn).getTime()/1000)}:R>` : ''}`).join('\n\n');
            return responder({ embeds: [new EmbedBuilder().setTitle(`Historial de ${objetivo.tag || objetivo.username}`).setDescription(desc.slice(0,4000))], ephemeral: esSlash });
        }
        if (nombre === 'caso') {
            const caso = casosModeracion.find(c => c.guildId === guild.id && c.id.toLowerCase() === String(datos.id).toLowerCase());
            return responder(caso ? { embeds: [embedCaso(caso)], ephemeral: esSlash } : { content: 'No se encontró ese ID de caso en este servidor.', ephemeral: esSlash });
        }
        if (nombre === 'quitar_sancion') {
            const caso = casosModeracion.find(c => c.guildId === guild.id && c.id.toLowerCase() === String(datos.id).toLowerCase());
            if (!caso) return responder({ content: '❌ No se encontró ese caso.', ephemeral: esSlash });
            if (!['activo','registrada'].includes(caso.estado)) return responder({ content: `Ese caso ya está en estado "${caso.estado}".`, ephemeral: esSlash });
            try {
                if (caso.metodo === 'timeout') {
                    const target = await guild.members.fetch(caso.usuarioId).catch(() => null);
                    if (target) await target.timeout(null, `Retirada ${caso.id}: ${datos.motivo}`);
                } else if (caso.metodo === 'ban' || caso.metodo === 'ban_temporal') {
                    await guild.bans.remove(caso.usuarioId, `Retirada ${caso.id}: ${datos.motivo}`);
                }
                caso.estado = 'retirada'; caso.retirada = { moderadorId:user.id, moderadorNombre:user.tag, fecha:new Date().toISOString(), motivo:datos.motivo.trim() };
                persistirModeracion(); await enviarLogModeracion(guild, caso, 'Sanción retirada');
                return responder({ content: `✅ Caso **${caso.id}** marcado como retirado. Se conserva el historial.`, ephemeral: esSlash });
            } catch(e) { return responder({ content: `❌ No se pudo retirar la sanción: ${e.message}`, ephemeral: esSlash }); }
        }
        if (nombre === 'limpiar') {
            const cantidad = Number(datos.cantidad);
            if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 100) return responder({ content: 'La cantidad debe estar entre 1 y 100.', ephemeral: esSlash });
            if (!channel || !channel.isTextBased() || !channel.messages) return responder({ content: 'Este canal no permite limpiar mensajes.', ephemeral: esSlash });
            const botMember = await guild.members.fetchMe();
            if (!botMember.permissionsIn(channel).has(PermissionFlagsBits.ManageMessages)) return responder({ content: 'El bot necesita Manage Messages en este canal.', ephemeral: esSlash });
            if (!member.permissions.has(PermissionFlagsBits.ManageMessages) && !esStaff(member)) return responder({ content: 'Necesitas permiso para gestionar mensajes.', ephemeral: esSlash });
            try {
                const fetched = await channel.messages.fetch({ limit: cantidad });
                const eliminables = fetched.filter(m => Date.now() - m.createdTimestamp < 14*24*60*60*1000);
                const antiguas = fetched.size - eliminables.size;
                const borradas = eliminables.size ? await channel.bulkDelete(eliminables, true) : new Map();
                return responder({ content: `🧹 Eliminados ${borradas.size} de ${cantidad} mensajes recientes.${antiguas ? ` ${antiguas} mensaje(s) tenían más de 14 días y no se pueden borrar en lote.` : ''}`, ephemeral: esSlash });
            } catch(e) { return responder({ content: `❌ No se pudieron eliminar todos los mensajes: ${e.message}`, ephemeral: esSlash }); }
        }
    }
    
    
    // ============================================================
    // SISTEMA DE POSTULACIONES
    // ============================================================
    const CANAL_POSTULACIONES_ACTIVAS = '1562599831204008007';
    const CANAL_LOGS_POSTULACIONES_ID = '1562622099745415258';
    const USUARIO_DECISION_POSTULACIONES_ID = '1353069786975699004';
    const ROLE_POSTULAR_CUALQUIER_RANGO_ID = '1543766939833339990';
    const ARCHIVO_POSTULACIONES = path.join(__dirname, 'postulaciones.json');
    const ROLES_POSTULACION = {
        middleman: { id: '1499596482322501802', nombre: 'Middleman', color: 0x3498DB, estilo: 1 },
        moderador: { id: '1499595987411406998', nombre: 'Moderador', color: 0x2ECC71, estilo: 3 },
        administrador: { id: '1499606642898112612', nombre: 'Administrador', color: 0x9B59B6, estilo: 1 },
        'co-owner': { id: '1499597074642243686', nombre: 'Co-owner', color: 0xE74C3C, estilo: 4 }
    };
    const ORDEN_POSTULACION = ['middleman', 'moderador', 'administrador', 'co-owner'];
    let rangosPostulacion = [];
    let postulaciones = [];
    const postulacionesPendientes = new Map();
    
    function cargarPostulaciones() {
        try {
            if (!fs.existsSync(ARCHIVO_POSTULACIONES)) {
                fs.writeFileSync(ARCHIVO_POSTULACIONES, JSON.stringify({ rangos: [], postulaciones: [] }, null, 2));
            }
            const data = JSON.parse(fs.readFileSync(ARCHIVO_POSTULACIONES, 'utf8') || '{}');
            rangosPostulacion = Array.isArray(data.rangos) ? data.rangos : [];
            postulaciones = Array.isArray(data.postulaciones) ? data.postulaciones : [];
        } catch (e) { console.error('Error cargando postulaciones:', e.message); }
    }
    function guardarPostulaciones() {
        fs.writeFileSync(ARCHIVO_POSTULACIONES, JSON.stringify({ rangos: rangosPostulacion, postulaciones }, null, 2), 'utf8');
    }
    cargarPostulaciones();
    
    // ============================================================
    // CONEXIÓN CON THE GALACTICS BOT MANAGER
    // ============================================================
    
    async function enviarHeartbeat() {
        if (!client.user) return;
    
        if (!process.env.TG_API_SECRET) {
            console.error('❌ Falta TG_API_SECRET.');
            return;
        }
    
        try {
            const response = await fetch(
                'https://the-galactics-bot-manager.pages.dev/api/bridge/heartbeat',
                {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${process.env.TG_API_SECRET}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        botId: client.user.id,
                        username: client.user.tag,
                        guildCount: client.guilds.cache.size,
                        uptime: Math.floor(process.uptime()),
                        ping: Number.isFinite(client.ws.ping) ? client.ws.ping : null,
                        memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024)
                    })
                }
            );
    
            if (!response.ok) {
                console.error(`⚠️ Heartbeat rechazado. HTTP ${response.status}`);
                return;
            }
    
            console.log('💓 Heartbeat enviado correctamente al dashboard.');
        } catch (error) {
            console.error('⚠️ Error enviando heartbeat:', error.message);
        }
    }
    
    
    // ============================================================
    // INTEGRACIÓN THE GALACTICS BOT MANAGER (acciones + telemetría)
    // ============================================================
    const TG_MANAGER_URL = 'https://the-galactics-bot-manager.pages.dev';
    let tgManagerPolling = false;
    let tgManagerConfigSnapshot = '';
    const tgManagerCommandUsage = Object.create(null);
    const tgManagerRecentLogs = [];
    
    function tgManagerLog(message, level = 'info') {
        tgManagerRecentLogs.push({
            timestamp: new Date().toISOString(),
            level,
            message: String(message || '').slice(0, 500)
        });
        while (tgManagerRecentLogs.length > 100) tgManagerRecentLogs.shift();
        console[level === 'error' ? 'error' : 'log']('[Bot Manager] ' + message);
    }
    
    async function tgManagerRequest(route, options = {}) {
        const secret = process.env.TG_API_SECRET;
        if (!secret) throw new Error('Falta configurar TG_API_SECRET en el hosting.');
        const response = await fetch(TG_MANAGER_URL + route, {
            ...options,
            headers: {
                'Authorization': 'Bearer ' + secret,
                'Content-Type': 'application/json',
                ...(options.headers || {})
            },
            signal: AbortSignal.timeout(15000)
        });
        if (!response.ok) {
            const body = await response.text().catch(() => '');
            throw new Error('HTTP ' + response.status + (body ? ': ' + body.slice(0, 180) : ''));
        }
        const type = response.headers.get('content-type') || '';
        return type.includes('application/json') ? response.json() : response.text();
    }
    
    function tgManagerPermission(member, permission) {
        return !!member && (member.id === member.guild.ownerId ||
            member.permissions.has(PermissionFlagsBits.Administrator) ||
            member.permissions.has(permission));
    }
    
    function tgManagerDuration(value) {
        const match = String(value || '').trim().match(/^(\d{1,2})(m|h|d)$/i);
        if (!match) return null;
        const amount = Number(match[1]);
        const unit = match[2].toLowerCase();
        const ms = amount * (unit === 'd' ? 86400000 : unit === 'h' ? 3600000 : 60000);
        return Number.isSafeInteger(ms) && ms >= 60000 && ms <= 28 * 86400000 ? ms : null;
    }
    
    async function tgManagerModerationLog(guild, targetUser, actor, type, reason, state = 'ejecutada') {
        const entry = {
            id: nuevoIdCaso(),
            guildId: guild.id,
            usuarioId: targetUser.id,
            usuarioNombre: targetUser.tag || targetUser.username,
            tipo: type,
            motivo: String(reason).slice(0, 1000),
            moderadorId: actor.id,
            moderadorNombre: actor.user.tag,
            creadoEn: new Date().toISOString(),
            duracionMs: null,
            expiraEn: null,
            estado: state,
            retirada: null,
            metodo: type
        };
        casosModeracion.push(entry);
        if (type === 'advertencia') advertenciasModeracion.push(entry);
        persistirModeracion();
        await enviarLogModeracion(guild, entry, 'Acción desde Bot Manager: ' + type);
        return entry;
    }
    
    async function tgManagerExecuteAction(action) {
        const guild = await client.guilds.fetch(String(action.guildId)).catch(() => null);
        if (!guild) throw new Error('El bot ya no está en el servidor indicado.');
        const actor = await guild.members.fetch(String(action.requestedBy)).catch(() => null);
        if (!actor) throw new Error('El usuario que solicitó la acción ya no pertenece al servidor.');
        const botMember = await guild.members.fetchMe().catch(() => null);
        if (!botMember) throw new Error('No se pudo comprobar el miembro del bot en el servidor.');
    
        if (['warn', 'timeout', 'kick', 'ban'].includes(action.type)) {
            const targetUser = await client.users.fetch(String(action.userId)).catch(() => null);
            if (!targetUser) throw new Error('No se encontró al usuario objetivo.');
            const target = await guild.members.fetch(targetUser.id).catch(() => null);
            if (!target) throw new Error('El usuario objetivo no está actualmente en el servidor.');
            const reason = String(action.reason || '').trim();
            if (reason.length < 3 || reason.length > 1000) throw new Error('El motivo debe tener entre 3 y 1000 caracteres.');
            if (!jerarquiaPermite(actor, target, botMember)) {
                throw new Error('La jerarquía no permite actuar sobre ese usuario. No se puede moderar al dueño, al bot, a uno mismo ni a un superior.');
            }
    
            if (action.type === 'warn') {
                if (!tgManagerPermission(actor, PermissionFlagsBits.ModerateMembers)) throw new Error('Necesitas el permiso Moderar miembros.');
                const entry = await tgManagerModerationLog(guild, targetUser, actor, 'advertencia', reason, 'registrada');
                return 'Advertencia registrada. Caso ' + entry.id;
            }
    
            if (action.type === 'timeout') {
                if (!tgManagerPermission(actor, PermissionFlagsBits.ModerateMembers)) throw new Error('Necesitas el permiso Moderar miembros.');
                const duration = tgManagerDuration(action.duration);
                if (!duration) throw new Error('Duración inválida. Usa 1m–28d (por ejemplo, 10m, 2h o 7d).');
                const entry = await aplicarCasoModeracion(guild, actor, targetUser, 'timeout', reason, duration);
                return 'Timeout aplicado. Caso ' + entry.id;
            }
    
            if (action.type === 'kick') {
                if (!tgManagerPermission(actor, PermissionFlagsBits.KickMembers)) throw new Error('Necesitas el permiso Expulsar miembros.');
                if (!botMember.permissions.has(PermissionFlagsBits.KickMembers)) throw new Error('Al bot le falta el permiso Expulsar miembros.');
                await target.kick(reason);
                const entry = await tgManagerModerationLog(guild, targetUser, actor, 'kick', reason);
                return 'Usuario expulsado. Caso ' + entry.id;
            }
    
            if (action.type === 'ban') {
                if (!tgManagerPermission(actor, PermissionFlagsBits.BanMembers)) throw new Error('Necesitas el permiso Banear miembros.');
                if (!botMember.permissions.has(PermissionFlagsBits.BanMembers)) throw new Error('Al bot le falta el permiso Banear miembros.');
                const entry = await aplicarCasoModeracion(guild, actor, targetUser, 'ban', reason, null);
                return 'Usuario baneado. Caso ' + entry.id;
            }
        }
    
        if (action.type === 'announcement') {
            const channel = await guild.channels.fetch(String(action.channelId)).catch(() => null);
            if (!channel || !channel.isTextBased() || !channel.send) throw new Error('No se encontró un canal de texto válido.');
            if (!actor.permissionsIn(channel).has(PermissionFlagsBits.SendMessages)) throw new Error('Necesitas permiso para enviar mensajes en ese canal.');
            const perms = botMember.permissionsIn(channel);
            if (!perms.has(PermissionFlagsBits.ViewChannel) || !perms.has(PermissionFlagsBits.SendMessages)) throw new Error('Al bot le faltan permisos para publicar en ese canal.');
            const content = String(action.content || '').trim();
            if (!content || content.length > 2000) throw new Error('El anuncio debe tener entre 1 y 2000 caracteres.');
            await channel.send({ content, allowedMentions: { parse: [] } });
            return 'Anuncio publicado en #' + channel.name;
        }
    
        if (action.type === 'message') {
            const channel = await guild.channels.fetch(String(action.channelId)).catch(() => null);
            if (!channel || !channel.isTextBased() || !channel.send) throw new Error('No se encontró un canal de texto válido en ese servidor.');
            if (!actor.permissionsIn(channel).has(PermissionFlagsBits.SendMessages)) throw new Error('Necesitas el permiso Enviar mensajes en ese canal.');
            const botPermissions = botMember.permissionsIn(channel);
            if (!botPermissions.has(PermissionFlagsBits.ViewChannel) || !botPermissions.has(PermissionFlagsBits.SendMessages)) {
                throw new Error('Al bot le faltan permisos para ver o escribir en ese canal.');
            }
            const content = String(action.content || '').trim();
            if (!content || content.length > 2000) throw new Error('El mensaje debe tener entre 1 y 2000 caracteres.');
            await channel.send({ content, allowedMentions: { parse: [] } });
            return 'Mensaje enviado en #' + channel.name;
        }
    
        if (action.type === 'purge') {
            if (!tgManagerPermission(actor, PermissionFlagsBits.ManageMessages)) throw new Error('Necesitas Gestionar mensajes.');
            const channel = await guild.channels.fetch(String(action.channelId)).catch(() => null);
            if (!channel || !channel.isTextBased() || !channel.bulkDelete) throw new Error('Canal no válido para limpiar mensajes.');
            const perms = botMember.permissionsIn(channel);
            if (!perms.has(PermissionFlagsBits.ViewChannel) || !perms.has(PermissionFlagsBits.ReadMessageHistory) || !perms.has(PermissionFlagsBits.ManageMessages)) throw new Error('Al bot le faltan permisos para leer y gestionar mensajes.');
            const amount = Number(action.amount);
            if (!Number.isInteger(amount) || amount < 1 || amount > 100) throw new Error('Cantidad inválida (1–100).');
            const deleted = await channel.bulkDelete(amount, true);
            return 'Mensajes eliminados: ' + deleted.size;
        }
    
        if (action.type === 'slowmode') {
            if (!tgManagerPermission(actor, PermissionFlagsBits.ManageChannels)) throw new Error('Necesitas Gestionar canales.');
            const channel = await guild.channels.fetch(String(action.channelId)).catch(() => null);
            if (!channel || !channel.isTextBased() || !channel.setRateLimitPerUser) throw new Error('Canal no válido.');
            if (!botMember.permissionsIn(channel).has(PermissionFlagsBits.ManageChannels)) throw new Error('Al bot le falta Gestionar canales.');
            const seconds = Number(action.seconds);
            if (!Number.isInteger(seconds) || seconds < 0 || seconds > 21600) throw new Error('Slowmode inválido.');
            await channel.setRateLimitPerUser(seconds, 'Desde Bot Manager');
            return 'Slowmode configurado: ' + seconds + ' segundos.';
        }
    
        if (action.type === 'lock_channel') {
            if (!tgManagerPermission(actor, PermissionFlagsBits.ManageChannels)) throw new Error('Necesitas Gestionar canales.');
            const channel = await guild.channels.fetch(String(action.channelId)).catch(() => null);
            if (!channel || !channel.permissionOverwrites) throw new Error('Canal no válido.');
            if (!botMember.permissionsIn(channel).has(PermissionFlagsBits.ManageRoles)) throw new Error('Al bot le falta Gestionar roles.');
            await channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: false }, { reason: 'Desde Bot Manager' });
            return 'Canal bloqueado para @everyone.';
        }
    
        if (action.type === 'nickname') {
            if (!tgManagerPermission(actor, PermissionFlagsBits.ManageNicknames)) throw new Error('Necesitas Gestionar apodos.');
            const target = await guild.members.fetch(String(action.userId)).catch(() => null);
            if (!target) throw new Error('Miembro no encontrado.');
            if (!jerarquiaPermite(actor, target, botMember)) throw new Error('La jerarquía no permite cambiar ese apodo.');
            if (!botMember.permissions.has(PermissionFlagsBits.ManageNicknames)) throw new Error('Al bot le falta Gestionar apodos.');
            const nickname = String(action.nickname || '').trim().slice(0, 32);
            await target.setNickname(nickname || null, 'Desde Bot Manager');
            return 'Apodo actualizado.';
        }
    
        if (['add_role', 'remove_role'].includes(action.type)) {
            if (!tgManagerPermission(actor, PermissionFlagsBits.ManageRoles)) throw new Error('Necesitas Gestionar roles.');
            const target = await guild.members.fetch(String(action.userId)).catch(() => null);
            const role = await guild.roles.fetch(String(action.roleId)).catch(() => null);
            if (!target || !role) throw new Error('Miembro o rol no encontrado.');
            if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) throw new Error('Al bot le falta Gestionar roles.');
            if (role.managed || role.position >= botMember.roles.highest.position || (role.position >= actor.roles.highest.position && actor.id !== guild.ownerId)) throw new Error('La jerarquía impide modificar ese rol.');
            if (!jerarquiaPermite(actor, target, botMember)) throw new Error('La jerarquía impide modificar a ese miembro.');
            if (action.type === 'add_role') await target.roles.add(role, 'Desde Bot Manager');
            else await target.roles.remove(role, 'Desde Bot Manager');
            return (action.type === 'add_role' ? 'Rol añadido: ' : 'Rol quitado: ') + role.name;
        }
    
        if (action.type === 'create_channel') {
            if (!tgManagerPermission(actor, PermissionFlagsBits.ManageChannels)) throw new Error('Necesitas el permiso Gestionar canales.');
            if (!botMember.permissions.has(PermissionFlagsBits.ManageChannels)) throw new Error('Al bot le falta el permiso Gestionar canales.');
            const name = String(action.name || '').trim().toLowerCase().replace(/[^a-z0-9áéíóúñ_-]/gi, '-').replace(/-+/g, '-').slice(0, 100);
            if (!name) throw new Error('Nombre de canal inválido.');
            const type = action.channelType === 'voice' ? 2 : action.channelType === 'text' ? 0 : null;
            if (type === null) throw new Error('Tipo de canal inválido.');
            let parent = null;
            if (action.parentId) {
                parent = await guild.channels.fetch(String(action.parentId)).catch(() => null);
                if (!parent || parent.type !== 4) throw new Error('La categoría seleccionada no existe en este servidor.');
            }
            const created = await guild.channels.create({ name, type, ...(parent ? { parent: parent.id } : {}) });
            return 'Canal creado: #' + created.name;
        }
    
        if (action.type === 'create_role') {
            if (!tgManagerPermission(actor, PermissionFlagsBits.ManageRoles)) throw new Error('Necesitas el permiso Gestionar roles.');
            if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) throw new Error('Al bot le falta el permiso Gestionar roles.');
            const name = String(action.name || '').trim().slice(0, 100);
            if (!name) throw new Error('Nombre de rol inválido.');
            const colorText = String(action.color || '').replace('#', '');
            const color = /^[0-9a-fA-F]{6}$/.test(colorText) ? parseInt(colorText, 16) : undefined;
            const created = await guild.roles.create({
                name,
                ...(color !== undefined ? { color } : {}),
                permissions: []
            });
            return 'Rol creado: ' + created.name;
        }
    
        throw new Error('Tipo de acción desconocido: ' + String(action.type));
    }
    
    async function tgManagerPollActions() {
        if (tgManagerPolling || !client.isReady() || !process.env.TG_API_SECRET) return;
        tgManagerPolling = true;
        try {
            const payload = await tgManagerRequest('/api/bridge/actions');
            const actions = Array.isArray(payload?.actions) ? payload.actions.slice(0, 20) : [];
            const completed = [];
            for (const action of actions) {
                if (!action || typeof action.id !== 'string') continue;
                try {
                    const result = await tgManagerExecuteAction(action);
                    tgManagerLog('Acción ' + action.type + ' completada (' + action.id + '): ' + result);
                } catch (error) {
                    tgManagerLog('Acción ' + action.type + ' rechazada (' + action.id + '): ' + error.message, 'error');
                } finally {
                    completed.push(action.id);
                }
            }
            if (completed.length) {
                await tgManagerRequest('/api/bridge/actions', {
                    method: 'POST',
                    body: JSON.stringify({ completed })
                });
            }
        } catch (error) {
            tgManagerLog('No se pudo consultar la cola de acciones: ' + error.message, 'error');
        } finally {
            tgManagerPolling = false;
        }
    }
    
    async function tgManagerApplyConfig() {
        if (!client.isReady() || !process.env.TG_API_SECRET) return;
        try {
            const config = await tgManagerRequest('/api/bridge/config');
            const snapshot = JSON.stringify(config || {});
            if (snapshot === tgManagerConfigSnapshot) return;
            const presenceTypes = { PLAYING: 0, STREAMING: 1, LISTENING: 2, WATCHING: 3, COMPETING: 5 };
            const typeName = String(config?.presence?.type || 'PLAYING').toUpperCase();
            const activityType = presenceTypes[typeName] ?? 0;
            const activityText = String(config?.presence?.text || config?.identity?.activityText || 'The Galactics').slice(0, 128);
            client.user.setPresence({
                status: 'online',
                activities: [{ name: activityText, type: activityType }]
            });
            const displayName = String(config?.identity?.displayName || '').trim().slice(0, 32);
            if (displayName && displayName !== client.user.username) {
                await client.user.setUsername(displayName).catch(error => {
                    tgManagerLog('No se pudo actualizar el nombre global del bot: ' + error.message, 'error');
                });
            }
            tgManagerConfigSnapshot = snapshot;
            tgManagerLog('Configuración de presencia e identidad sincronizada.');
        } catch (error) {
            tgManagerLog('No se pudo sincronizar la configuración: ' + error.message, 'error');
        }
    }
    
    async function tgManagerSendTelemetry() {
        if (!client.isReady() || !process.env.TG_API_SECRET) return;
        try {
            const guilds = [];
            for (const guild of client.guilds.cache.values()) {
                const channels = [...guild.channels.cache.values()].slice(0, 300).map(channel => ({
                    id: channel.id,
                    name: channel.name,
                    type: channel.type
                }));
                const roles = [...guild.roles.cache.values()].slice(0, 200).map(role => ({
                    id: role.id,
                    name: role.name
                }));
                guilds.push({
                    id: guild.id,
                    name: guild.name,
                    memberCount: guild.memberCount,
                    channels,
                    roles
                });
            }
            await tgManagerRequest('/api/bridge/events', {
                method: 'POST',
                body: JSON.stringify({ guilds: guilds.slice(0, 100), logs: tgManagerRecentLogs.slice(-100), commandUsage: tgManagerCommandUsage })
            });
        } catch (error) {
            tgManagerLog('No se pudo enviar telemetría al panel: ' + error.message, 'error');
        }
    }
    
    function rangoMasAltoPostulacion(member) {
        if (!member) return -1;
        // El dueño del servidor equivale al nivel más alto.
        if (member.id === member.guild.ownerId) return 4;
        for (let i = ORDEN_POSTULACION.length - 1; i >= 0; i--) {
            if (member.roles.cache.has(ROLES_POSTULACION[ORDEN_POSTULACION[i]].id)) return i;
        }
        return -1;
    }
    function rangosPermitidosPara(member) {
        // Este rol especial puede postularse a cualquier rango habilitado, sin importar su jerarquía.
        if (member && member.roles.cache.has(ROLE_POSTULAR_CUALQUIER_RANGO_ID)) return [...rangosPostulacion];
        const nivel = rangoMasAltoPostulacion(member);
        // Los miembros base (incluido el rango Watones si no tiene un ID configurado aquí)
        // solo pueden solicitar Middleman; cada rango staff avanza exactamente un nivel.
        const objetivo = nivel < 0 ? 0 : nivel + 1;
        return rangosPostulacion.filter(r => ORDEN_POSTULACION.indexOf(r) === objetivo);
    }
    function esAdminPostulaciones(member) {
        return !!member && (member.id === member.guild.ownerId ||
            member.permissions.has(PermissionFlagsBits.Administrator) ||
            member.roles.cache.has(ROLES_POSTULACION['co-owner'].id) ||
            member.roles.cache.has(ROLES_POSTULACION.administrador.id));
    }
    function crearPanelPostulaciones(color = 0xF39C12) {
        return {
            embeds: [new EmbedBuilder()
                .setColor(color)
                .setTitle('🎃 Postulaciones | The Galactics')
                .setDescription('¿Quieres crecer dentro del equipo? Inicia tu postulación desde el botón de abajo.\n\nEl sistema solo mostrará los rangos disponibles según tu rango actual y el stock habilitado por la administración.')
                .setImage(GIF_NUEVO)
                .setFooter({ text: 'The Galactics • Sistema oficial de postulaciones' })],
            components: [new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('postulacion:iniciar').setLabel('Iniciar postulación').setEmoji('📝').setStyle(4)
            )]
        };
    }
    function crearBotonesRangos(member) {
        const permitidos = rangosPermitidosPara(member);
        const fila = new ActionRowBuilder();
        for (const rango of rangosPostulacion) {
            const info = ROLES_POSTULACION[rango];
            const permitido = permitidos.includes(rango);
            fila.addComponents(new ButtonBuilder()
                .setCustomId(`postulacion:rango:${rango}`)
                .setLabel(info.nombre)
                .setStyle(info.estilo)
                .setDisabled(!permitido));
        }
        return fila;
    }
    function bloqueCodigoPostulacion(valor) {
        const limpio = String(valor ?? 'No disponible').replace(/```/g, "'''").slice(0, 980);
        return '```\n' + limpio + '\n```';
    }

    function obtenerEstadisticasMiddleman(usuarioId) {
        const resenas = resenasBD.get(usuarioId) || [];
        const total = resenas.length;
        const promedio = total
            ? resenas.reduce((suma, resena) => suma + (Number(resena.estrellas) || 0), 0) / total
            : 0;
        const ultimas = [...resenas]
            .sort((a, b) => new Date(b.fecha || 0) - new Date(a.fecha || 0))
            .slice(0, 5);
        return {
            total,
            ticketsReclamados: ticketsReclamadosBD.get(usuarioId) || 0,
            resenasAlta: resenas.filter(r => Number(r.estrellas) >= 4).length,
            resenasMedia: resenas.filter(r => Number(r.estrellas) === 3).length,
            resenasBaja: resenas.filter(r => Number(r.estrellas) <= 2).length,
            promedio: total ? promedio.toFixed(2) : 'Sin calificaciones',
            detalle: ultimas.length
                ? ultimas.map((r, i) => `${i + 1}. ${'⭐'.repeat(Math.max(0, Math.min(5, Number(r.estrellas) || 0)))} (${r.estrellas}/5) — ${String(r.comentario || 'Sin comentario').replace(/\s+/g, ' ').slice(0, 130)}`).join('\n')
                : 'Todavía no tiene reseñas registradas.'
        };
    }

    function crearEmbedRegistroPostulacion(p, texto = null, incluirDatosExtra = true, colorOverride = null) {
        const estado = p.estado || 'activa';
        const colores = { activa: 0x3498DB, aceptada: 0x2ECC71, rechazada: 0xE74C3C };
        const nombresEstado = { activa: 'Pendiente de revisión', aceptada: 'Aceptada', rechazada: 'Rechazada' };
        const embed = new EmbedBuilder()
            .setColor(colorOverride ?? colores[estado] ?? 0x3498DB)
            .setTitle('📋 Registro de postulación')
            .setDescription(texto || 'Nueva solicitud recibida. Revisa los antecedentes del postulante.')
            .addFields(
                { name: 'Postulante', value: `<@${p.usuarioId}>\n${bloqueCodigoPostulacion(p.usuarioNombre || 'Usuario')}`, inline: false },
                { name: 'Rango solicitado', value: bloqueCodigoPostulacion(ROLES_POSTULACION[p.rango]?.nombre || p.rango), inline: true },
                { name: 'Fecha', value: bloqueCodigoPostulacion(p.fecha || 'No disponible'), inline: false }
            );
        const respuesta = String(p.respuesta || 'Sin respuesta');
        const partesRespuesta = respuesta.match(/[\s\S]{1,950}/g) || ['Sin respuesta'];
        partesRespuesta.slice(0, 2).forEach((parte, indice) => {
            embed.addFields({
                name: partesRespuesta.length > 1 ? `Respuesta (${indice + 1}/${partesRespuesta.length})` : 'Respuesta',
                value: bloqueCodigoPostulacion(parte),
                inline: false
            });
        });
        if (incluirDatosExtra && p.rango === 'moderador') {
            const stats = p.estadisticasMiddleman || obtenerEstadisticasMiddleman(p.usuarioId);
            const resumenResenas = [
                `Tickets reclamados: ${stats.ticketsReclamados}`,
                `Tickets con reseña ALTA: ${stats.resenasAlta ?? 0}`,
                `Tickets con reseña MEDIA: ${stats.resenasMedia ?? 0}`,
                `Tickets con reseña BAJA: ${stats.resenasBaja ?? 0}`,
                `PROMEDIO: ${stats.promedio}`
            ].join('\n');
            embed.addFields(
                { name: 'Datos extra · Actividad como Middleman', value: bloqueCodigoPostulacion(resumenResenas), inline: false },
                { name: 'Últimas reseñas recibidas', value: bloqueCodigoPostulacion(stats.detalle), inline: false }
            );
        }
        if (p.decididoPor) embed.addFields(
            { name: 'Decidido por', value: `<@${p.decididoPor}>`, inline: true },
            { name: 'Fecha de decisión', value: bloqueCodigoPostulacion(p.fechaDecision || 'No disponible'), inline: true }
        );
        embed.setFooter({ text: `ID: ${p.id}` }).setTimestamp();
        return embed;
    }
    function filaDecisionPostulacion(p) {
        if ((p.estado || 'activa') !== 'activa') return [];
        return [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`postulacion:decision:aceptar:${p.id}`).setLabel('Aceptar').setEmoji('✅').setStyle(3),
            new ButtonBuilder().setCustomId(`postulacion:decision:rechazar:${p.id}`).setLabel('Rechazar').setEmoji('❌').setStyle(4)
        )];
    }

    async function enviarPanelDecisionPostulacion(p) {
        try {
            const destinatario = await client.users.fetch(USUARIO_DECISION_POSTULACIONES_ID);
            await destinatario.send({
                content: `Nueva postulación pendiente · ${ROLES_POSTULACION[p.rango]?.nombre || p.rango}\nPostulante: <@${p.usuarioId}> · ID: ${p.id}`,
                embeds: [crearEmbedRegistroPostulacion(p)],
                components: filaDecisionPostulacion(p),
                allowedMentions: { parse: [] }
            });
            return true;
        } catch (error) {
            console.error(`No se pudo enviar el panel de decisión de la postulación ${p.id} al usuario ${USUARIO_DECISION_POSTULACIONES_ID}:`, error.message);
            return false;
        }
    }
    function crearPaginaPostulaciones(lista, rango, pagina = 0) {
        const totalPaginas = Math.max(1, Math.ceil(lista.length / 10));
        const actual = Math.max(0, Math.min(Number(pagina) || 0, totalPaginas - 1));
        const embeds = lista.slice(actual * 10, actual * 10 + 10).map(p => {
            const estado = ({ activa: 'Pendiente', aceptada: 'Aceptada', rechazada: 'Rechazada' })[p.estado || 'activa'];
            const stats = p.rango === 'moderador' ? (p.estadisticasMiddleman || obtenerEstadisticasMiddleman(p.usuarioId)) : null;
            return new EmbedBuilder()
                .setColor(ROLES_POSTULACION[p.rango]?.color || 0x3498DB)
                .setTitle(`Postulación · ${ROLES_POSTULACION[p.rango]?.nombre || p.rango}`)
                .addFields(
                    { name: 'Postulante', value: `<@${p.usuarioId}>\n${bloqueCodigoPostulacion(p.usuarioNombre || 'Usuario')}`, inline: false },
                    { name: 'Estado', value: bloqueCodigoPostulacion(estado), inline: true },
                    { name: 'Fecha', value: bloqueCodigoPostulacion(p.fecha || 'No disponible'), inline: true },
                    ...(stats ? [
                        { name: 'Datos extra · Tickets reclamados', value: bloqueCodigoPostulacion(stats.ticketsReclamados), inline: true },
                        { name: 'Tickets con reseña', value: bloqueCodigoPostulacion(stats.total), inline: true },
                        { name: 'Promedio de calificación', value: bloqueCodigoPostulacion(stats.promedio), inline: true },
                        { name: 'Reseñas recientes', value: bloqueCodigoPostulacion(stats.detalle), inline: false }
                    ] : []),
                    { name: 'Respuesta', value: bloqueCodigoPostulacion(String(p.respuesta || 'Sin respuesta').slice(0, 180)), inline: false }
                )
                .setFooter({ text: `ID: ${p.id} · Página ${actual + 1}/${totalPaginas}` });
        });
        const components = totalPaginas > 1 ? [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`postulacion:pagina:${rango}:${actual - 1}`).setLabel('Anterior').setEmoji('◀️').setStyle(2).setDisabled(actual === 0),
            new ButtonBuilder().setCustomId(`postulacion:pagina:${rango}:${actual + 1}`).setLabel('Siguiente').setEmoji('▶️').setStyle(2).setDisabled(actual >= totalPaginas - 1)
        )] : [];
        return { embeds, components, pagina: actual, totalPaginas };
    }
    async function logPostulacion(guild, texto, postulacion = null) {
        try {
            const canal = await guild.channels.fetch(CANAL_LOGS_POSTULACIONES_ID).catch(() => null);
            if (!canal || !canal.isTextBased()) return;
            if (postulacion) {
                await canal.send({ embeds: [crearEmbedRegistroPostulacion(postulacion, texto, true, ROLES_POSTULACION[postulacion.rango]?.color ?? 0x9B59B6)], allowedMentions: { parse: [] } });
                return;
            }
            const embed = new EmbedBuilder().setColor(0xF39C12).setTitle('📋 Registro de postulaciones').setDescription(texto).setTimestamp();
            await canal.send({ embeds: [embed], allowedMentions: { parse: [] } });
        } catch (e) { console.error('Error enviando log de postulación:', e.message); }
    }
    function textoPostulacion(p) {
        return `Postulante: <@${p.usuarioId}> (${p.usuarioNombre})\nRango solicitado: ${ROLES_POSTULACION[p.rango]?.nombre || p.rango}\nFecha: ${p.fecha}\nEstado: ${p.estado}\n¿Por qué te quieres postular?:\n${p.respuesta || '(sin respuesta)'}\n${'-'.repeat(50)}\n`;
    }
    async function enviarPostulacionesTXT(interaction, rango) {
        const lista = postulaciones.filter(p => p.guildId === interaction.guildId && p.rango === rango);
        const postulantes = lista.length ? lista.map(p => `${p.usuarioNombre} (<@${p.usuarioId}>)\n¿Por qué se quiere postular?: ${p.respuesta}\nFecha: ${p.fecha}\n`).join('\n') : '';
        const contenido = `POSTULANTES:\n\n${postulantes}\n\n${'_'.repeat(90)}\n\n` +
            `${ROLES_POSTULACION[rango].nombre.toUpperCase()} (elegidos)\n\n\n${'_'.repeat(90)}\n\n` +
            `NO ELEGIDOS (${rango})\n\n\n${'_'.repeat(90)}\n`;
        const adjunto = new AttachmentBuilder(Buffer.from(contenido, 'utf8'), { name: 'TXT RESULTADOS.txt' });
        return interaction.reply({ content: `📄 Resultados de postulaciones para **${ROLES_POSTULACION[rango].nombre}** (${lista.length}).`, files: [adjunto], ephemeral: true });
    }
    
    // ============================================================
    // READY
    // ============================================================
    
    // ============================================================
    // TRANSCRIPTS DE TICKETS
    // ============================================================
    async function crearTranscriptTicket(channel) {
        const mensajes = [];
        let before;
        try {
            while (true) {
                const opciones = { limit: 100 };
                if (before) opciones.before = before;
                const lote = await channel.messages.fetch(opciones);
                if (!lote.size) break;
                mensajes.push(...lote.values());
                before = lote.last().id;
                if (lote.size < 100) break;
            }
            mensajes.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
            const lineas = [
                'TRANSCRIPT DEL TICKET',
                'Canal: #' + channel.name,
                'ID del canal: ' + channel.id,
                'Servidor: ' + (channel.guild?.name || 'Desconocido'),
                'Generado: ' + new Date().toLocaleString('es-CL', { timeZone: 'America/Santiago' }),
                'Mensajes: ' + mensajes.length,
                '='.repeat(80),
                ''
            ];
            for (const mensaje of mensajes) {
                const fecha = new Date(mensaje.createdTimestamp).toLocaleString('es-CL', {
                    timeZone: 'America/Santiago', year: 'numeric', month: '2-digit',
                    day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
                    hour12: false
                });
                const autor = mensaje.author
                    ? (mensaje.author.tag || mensaje.author.username) + ' (ID: ' + mensaje.author.id + ')'
                    : 'Usuario desconocido';
                lineas.push('[' + fecha + '] ' + autor);
                lineas.push(mensaje.content || '(sin texto)');
                for (const adjunto of mensaje.attachments.values()) {
                    lineas.push('[Archivo adjunto: ' + adjunto.name + '] ' + adjunto.url);
                }
                for (const embed of mensaje.embeds) {
                    if (embed.title) lineas.push('[Embed: ' + embed.title + ']');
                    if (embed.description) lineas.push('[Descripción del embed: ' + embed.description + ']');
                    if (embed.url) lineas.push('[Enlace del embed: ' + embed.url + ']');
                }
                for (const sticker of mensaje.stickers.values()) {
                    lineas.push('[Sticker: ' + sticker.name + ']');
                }
                lineas.push('-'.repeat(80), '');
            }
            if (!mensajes.length) lineas.push('No se encontraron mensajes en el canal.');
            const nombreSeguro = String(channel.name || 'ticket').replace(/[^a-z0-9-_]/gi, '-').slice(0, 60);
            return new AttachmentBuilder(Buffer.from(lineas.join('\n'), 'utf8'), {
                name: 'transcript-' + nombreSeguro + '.txt'
            });
        } catch (error) {
            console.error('Error creando transcript del ticket ' + channel.id + ':', error);
            const contenido = 'No se pudo generar el transcript completo.\nCanal: ' + channel.name +
                '\nID: ' + channel.id + '\nError: ' + (error.message || String(error));
            return new AttachmentBuilder(Buffer.from(contenido, 'utf8'), {
                name: 'transcript-' + channel.id + '-ERROR.txt'
            });
        }
    }

    client.once('ready', async function() {
    
        console.log('✅ Bot conectado como: ' + client.user.tag);
    
        // Conexión con The Galactics Bot Manager eliminada (ya no se usa).

        try {
    
            await client.application.commands.set([
                {
                    name: 'ver',
                    description: 'Consultar estadísticas de tickets',
                    options: [
                        {
                            type: ApplicationCommandOptionType.SubcommandGroup,
                            name: 'tickets',
                            description: 'Estadísticas de tickets reclamados',
                            options: [
                                {
                                    type: ApplicationCommandOptionType.Subcommand,
                                    name: 'reclamados',
                                    description: 'Ver tickets reclamados de un usuario',
                                    options: [
                                        {
                                            name: 'usuario',
                                            description: 'Usuario del que quieres consultar los tickets',
                                            type: ApplicationCommandOptionType.User,
                                            required: true
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                },

    
                {
                    name: 'ppp',
                    description: 'Abrir un ticket a nombre de un usuario (Staff)',
                    options: [
                        { name: 'usuario', description: 'Usuario que aparecerá como creador del ticket', type: ApplicationCommandOptionType.User, required: true },
                        { name: 'tipo', description: 'Tipo de ticket', type: ApplicationCommandOptionType.String, required: true, choices: [
                            { name: 'Reporte', value: 'reportar' },
                            { name: 'Ayuda', value: 'ayuda' },
                            { name: 'Pregunta', value: 'pregunta' },
                            { name: 'Soporte', value: 'soporte' }
                        ] }
                    ]
                },

                {
                    name: 'panel_middleman',
                    description: 'Enviar el panel de Middleman (Solo Admin)',
                    options: [opcionColorPanel()]
                },
    
                {
                    name: 'panel_soporte',
                    description: 'Enviar el panel de Soporte General (Solo Admin)',
                    options: [opcionColorPanel()]
                },
    
                {
                    name: 'añadir',
                    description: 'Añadir un usuario al ticket',
    
                    options: [
                        {
                            name: 'usuario',
                            description: 'Usuario a añadir al ticket',
                            type: ApplicationCommandOptionType.User,
                            required: true
                        }
                    ]
                },
    
                {
                    name: 'force_ticket',
                    description: 'Forzar el cierre del ticket sin necesidad de reseña'
                },
    
                {
                    name: 'reseñar',
                    description: 'Calificar al Middleman asignado al ticket',
    
                    options: [
                        {
                            name: 'usuario',
                            description: 'Selecciona al Middleman asignado',
                            type: ApplicationCommandOptionType.User,
                            required: true
                        },
    
                        {
                            name: 'estrellas',
                            description: 'Calificación de 1 a 5',
                            type: ApplicationCommandOptionType.Integer,
                            required: true,
                            min_value: 1,
                            max_value: 5
                        },
    
                        {
                            name: 'comentario',
                            description: 'Comentario u opinión',
                            type: ApplicationCommandOptionType.String,
                            required: false
                        }
                    ]
                },
    
                {
                    name: 'reseñas',
                    description: 'Ver todas las reseñas de un usuario',
    
                    options: [
                        {
                            name: 'usuario',
                            description: 'Usuario a consultar',
                            type: ApplicationCommandOptionType.User,
                            required: true
                        }
                    ]
                },
    
                {
                    name: 'repuntuaciones',
                    description: 'Muestra el Top 10 de mejores calificaciones'
                },
    
                {
                    name: 'spin',
                    description: 'Ruleta del perdón 50/50'
                },
                {
                    name: 'comandos',
                    description: 'Muestra los comandos disponibles.',
                    options: [
                        { type: ApplicationCommandOptionType.Subcommand, name: 'general', description: 'Comandos para miembros' },
                        { type: ApplicationCommandOptionType.Subcommand, name: 'staff', description: 'Comandos exclusivos del staff' }
                    ]
                },
                {
                    name: 'value_brainrot',
                    description: 'Consulta el valor de los brainrots.'
                },
                {
                    name: 'precios',
                    description: 'Muestra el panel de precios de Brainrots.'
                },
                {
                    name: 'reglas',
                    description: 'Muestra las reglas del servidor.',
                    options: [opcionColorPanel()]
                },
                {
                    name: 'registro',
                    description: 'Registrar una experiencia de un ticket de Middleman',
                    options: [
                        { name: 'ticket', description: 'Canal del ticket que se va a registrar', type: ApplicationCommandOptionType.Channel, required: true, channel_types: [0] },
                        { name: 'resultado', description: 'Resultado del caso', type: ApplicationCommandOptionType.String, required: true, choices: [
                            { name: 'Positivo', value: 'Positivo' },
                            { name: 'Negativo', value: 'Negativo' }
                        ]},
                        { name: 'relato', description: 'Relata la experiencia y qué pasó', type: ApplicationCommandOptionType.String, required: true },
                        { name: 'motivo', description: 'Motivo del registro', type: ApplicationCommandOptionType.String, required: true }
                    ]
                },
                {
                    name: 'panel_postulaciones',
                    description: 'Publicar el panel de postulaciones',
                    options: [opcionColorPanel()]
                },
                {
                    name: 'añadir_rangos',
                    description: 'Añadir un rango al stock de postulaciones',
                    options: [{ name: 'rango', description: 'Rango que deseas habilitar', type: ApplicationCommandOptionType.String, required: true, choices: [
                        { name: 'Middleman', value: 'middleman' }, { name: 'Moderador', value: 'moderador' }, { name: 'Administrador', value: 'administrador' }, { name: 'Co-owner', value: 'co-owner' }
                    ]}]
                },
                {
                    name: 'eliminar_rangos',
                    description: 'Eliminar un rango del stock de postulaciones',
                    options: [{ name: 'rango', description: 'Rango añadido que deseas deshabilitar', type: ApplicationCommandOptionType.String, required: true, choices: [
                        { name: 'Middleman', value: 'middleman' }, { name: 'Moderador', value: 'moderador' }, { name: 'Administrador', value: 'administrador' }, { name: 'Co-owner', value: 'co-owner' }
                    ]}]
                },
                {
                    name: 'postulaciones_activas',
                    description: 'Consultar las postulaciones activas de un rango',
                    options: [{ name: 'rango', description: 'Rango de la postulación', type: ApplicationCommandOptionType.String, required: true, choices: [
                        { name: 'Middleman', value: 'middleman' }, { name: 'Moderador', value: 'moderador' }, { name: 'Administrador', value: 'administrador' }, { name: 'Co-owner', value: 'co-owner' }
                    ]}]
                },
                {
                    name: 'clear_postulaciones_activas',
                    description: 'Borrar todas las postulaciones registradas y reiniciar el contador'
                },
                {
                    name: 'cmds', description: 'Ayuda de comandos por categoría',
                    options: [{ type: ApplicationCommandOptionType.Subcommand, name: 'postulaciones', description: 'Comandos y funciones del sistema de postulaciones' }]
                },
                {
                    name: 'crear',
                    description: 'Crear un sorteo de The Galactics',
                    options: [{
                        type: ApplicationCommandOptionType.Subcommand,
                        name: 'sorteo',
                        description: 'Configura y publica un sorteo',
                        options: [
                            { name: 'duracion', description: 'Ejemplo: 1m, 1h, 1d, 1w, 1y', type: ApplicationCommandOptionType.String, required: true },
                            { name: 'host', description: 'Persona que presenta el sorteo', type: ApplicationCommandOptionType.User, required: true },
                            { name: 'canal', description: 'Canal donde se publicará', type: ApplicationCommandOptionType.Channel, required: true, channel_types: [0, 5] },
                            { name: 'titulo', description: 'Premio o título del sorteo', type: ApplicationCommandOptionType.String, required: true, max_length: 200 },
                            { name: 'color', description: 'Color del sorteo', type: ApplicationCommandOptionType.String, required: true, choices: [
                                { name: 'Rojo', value: 'rojo' }, { name: 'Verde', value: 'verde' }, { name: 'Azul', value: 'azul' },
                                { name: 'Amarillo', value: 'amarillo' }, { name: 'Morado', value: 'morado' }, { name: 'Naranja', value: 'naranja' }, { name: 'Negro', value: 'negro' }
                            ]},
                            { name: 'contador', description: 'Mostrar cuenta regresiva de 10 segundos en general', type: ApplicationCommandOptionType.String, required: true, choices: [
                                { name: 'Sí', value: 'si' }, { name: 'No', value: 'no' }
                            ]},
                            { name: 'imagen', description: 'Adjunta una imagen para el sorteo', type: ApplicationCommandOptionType.Attachment, required: false }
                        ]
                    }, {
                        type: ApplicationCommandOptionType.Subcommand,
                        name: 'codigo',
                        description: 'Crear un código que se revela palabra por palabra',
                        options: [
                            { name: 'cantidad_palabras', description: 'Cantidad de partes del código (1 a 100)', type: ApplicationCommandOptionType.Integer, required: true, min_value: 1, max_value: 100 }
                        ]
                    }, {
                        type: ApplicationCommandOptionType.Subcommand,
                        name: 'codigo_auto',
                        description: 'Crear un código automáticamente desde sus partes'
                    }]},
                {
                    name: 'delete',
                    description: 'Eliminar códigos guardados',
                    default_member_permissions: PermissionFlagsBits.Administrator.toString(),
                    options: [{
                        type: ApplicationCommandOptionType.Subcommand,
                        name: 'code',
                        description: 'Eliminar todos los códigos guardados'
                    }]
                },
                ...definicionesComandosModeracion()
    
            ]);
    
            console.log('🤖 Comandos Slash registrados correctamente.');
            setInterval(() => procesarVencimientosBan().catch(err => console.error('Error revisando baneos temporales:', err)), 60 * 1000);
            procesarVencimientosBan().catch(err => console.error('Error inicial revisando baneos temporales:', err));
            for (const sorteo of sorteos) programarSorteo(sorteo);
            await reanudarCodigosActivos();
    
        } catch (err) {
    
            console.error('❌ Error al registrar comandos:', err);
    
        }
    });
    
    // ============================================================
    // INTERACTIONS
    // ============================================================
    
    client.on('interactionCreate', async function(interaction) {
        try {
            // Disponible para cualquier rama de la interacción; en slash será una cadena vacía.
            const customId = interaction.customId || '';
    
        // ========================================================
        // COMANDOS SLASH
        // ========================================================
    
        if (interaction.isChatInputCommand()) {
    
            const commandName = interaction.commandName;

            if (commandName === 'ver' && interaction.options.getSubcommandGroup(false) === 'tickets' && interaction.options.getSubcommand(false) === 'reclamados') {
                const objetivo = interaction.options.getUser('usuario', true);
                const esStaff = interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) ||
                    ROLES_STAFF_IDS.some(id => interaction.member?.roles?.cache?.has(id));
                const botones = [
                    new ButtonBuilder().setCustomId('ver_tickets_mm:' + objetivo.id).setLabel('Tickets MM').setStyle(BTN_STYLE.PRIMARY)
                ];
                if (esStaff) botones.push(
                    new ButtonBuilder().setCustomId('ver_tickets_staff:' + objetivo.id).setLabel('Tickets Staff').setStyle(BTN_STYLE.SECONDARY)
                );
                const fila = new ActionRowBuilder().addComponents(...botones);
                return interaction.reply({
                    content: 'Estadísticas de tickets de <@' + objetivo.id + '>. Selecciona qué quieres consultar:',
                    components: [fila],
                    ephemeral: true
                });
            }

            if (commandName === 'crear' && interaction.options.getSubcommand() === 'codigo_auto') {
                if (!interaction.guild || !interaction.channel?.isTextBased()) {
                    return interaction.reply({ content: 'Usa este comando dentro de un canal de texto del servidor.', ephemeral: true });
                }
                const modal = new ModalBuilder()
                    .setCustomId('codigo:auto:modal')
                    .setTitle('Crear código automáticamente')
                    .addComponents(new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId('partes')
                            .setLabel('Escribe una palabra por línea (máximo 100)')
                            .setStyle(TextInputStyle.Paragraph)
                            .setPlaceholder('GABITO\nPERKIN\nNETO\n...')
                            .setRequired(true)
                            .setMaxLength(4000)
                    ));
                return interaction.showModal(modal);
            }

            if (commandName === 'crear' && interaction.options.getSubcommand() === 'codigo') {
                const cantidad = interaction.options.getInteger('cantidad_palabras', true);
                const canalDestino = interaction.channel;
                if (!canalDestino || !canalDestino.isTextBased() || !interaction.guild) {
                    return interaction.reply({ content: '❌ Usa este comando dentro de un canal de texto de un servidor.', ephemeral: true });
                }
                // Limpia configuraciones pendientes antiguas del canal para evitar que
                // un editor abandonado bloquee la creación de un código nuevo.
                const pendientesAntiguos = codigos.filter(c =>
                    c.guildId === interaction.guildId &&
                    c.canalId === canalDestino.id &&
                    c.estado === 'pendiente'
                );
                if (pendientesAntiguos.length) {
                    const idsPendientes = new Set(pendientesAntiguos.map(c => c.id));
                    codigos = codigos.filter(c => !idsPendientes.has(c.id));
                    guardarCodigos();
                }

                const codigoActivo = codigos.find(c =>
                    c.guildId === interaction.guildId &&
                    c.canalId === canalDestino.id &&
                    c.estado === 'activo'
                );
                if (codigoActivo) {
                    return interaction.reply({ content: 'Ya hay un código en curso en este canal. Espera a que termine antes de crear otro.', ephemeral: true });
                }
                const codigo = {
                    id: require('crypto').randomUUID().slice(0, 10),
                    guildId: interaction.guildId,
                    canalId: canalDestino.id,
                    creadorId: interaction.user.id,
                    palabras: Array(cantidad).fill(''),
                    estado: 'pendiente',
                    creado: Date.now(),
                    indice: 0,
                    mensajesBot: []
                };
                codigos.push(codigo);
                guardarCodigos();
                return interaction.reply({
                    embeds: [embedCodigo(codigo)],
                    components: componentesEditorCodigo(codigo),
                    ephemeral: true
                });
            }

            if (commandName === 'delete' && interaction.options.getSubcommand() === 'code') {
                if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
                    return interaction.reply({ content: 'Necesitas permisos de administrador para borrar todos los códigos.', ephemeral: true });
                }
                for (const timer of temporizadoresCodigos.values()) clearTimeout(timer);
                temporizadoresCodigos.clear();
                const cantidadEliminada = codigos.length;
                codigos = [];
                guardarCodigos();
                return interaction.reply({ content: `Se eliminaron **${cantidadEliminada}** códigos guardados.`, ephemeral: true });
            }

            if (commandName === 'crear' && interaction.options.getSubcommand() === 'sorteo') {
                const opcionesSorteo = interaction.options;
                const servidorSorteo = interaction.guild;
                const usuarioSorteo = interaction.user;
                if (!servidorSorteo) return interaction.reply({ content: 'Este comando solo se puede usar dentro de un servidor.', ephemeral: true });
                const duracionTexto = opcionesSorteo.getString('duracion', true);
                const duracionMs = parsearDuracionSorteo(duracionTexto);
                if (!duracionMs) return interaction.reply({ content: 'Duración inválida. Usa formatos como `1m`, `1h`, `1d`, `1w` o `1y` (máximo 1 año).', ephemeral: true });
                const archivoImagen = opcionesSorteo.getAttachment('imagen');
                const imagen = archivoImagen ? archivoImagen.url : null;
                const host = opcionesSorteo.getUser('host', true);
                const canalDestino = opcionesSorteo.getChannel('canal', true);
                if (!canalDestino.isTextBased() || !canalDestino.send) return interaction.reply({ content: 'Selecciona un canal de texto válido.', ephemeral: true });
                const titulo = opcionesSorteo.getString('titulo', true).trim();
                const color = opcionesSorteo.getString('color', true);
                const contador = opcionesSorteo.getString('contador', true) === 'si';
                const s = {
                    id: require('crypto').randomUUID().slice(0, 10),
                    guildId: servidorSorteo.id, canalId: canalDestino.id, creadorId: usuarioSorteo.id, hostId: host.id,
                    titulo, imagen, color, contador, contadorEnviado: false,
                    creado: Date.now(), termina: Date.now() + duracionMs, participantes: [],
                    ganadoresAnteriores: [], ganadorId: null, estado: 'activo'
                };
                const publicado = await canalDestino.send({ embeds: [embedSorteo(s)], components: [filaParticipar(s)] }).catch(() => null);
                if (!publicado) return interaction.reply({ content: '❌ No pude publicar el sorteo. Revisa mis permisos en ese canal.', ephemeral: true });
                s.mensajeId = publicado.id;
                sorteos.push(s);
                guardarSorteos();
                programarSorteo(s);
                return interaction.reply({ content: `✅ Sorteo **${titulo}** publicado en <#${canalDestino.id}>. Termina <t:${Math.floor(s.termina / 1000)}:R>.`, ephemeral: true });
            }
    
            const options = interaction.options;
            const channel = interaction.channel;
            const user = interaction.user;
            const member = interaction.member;

    
    
            const guild = interaction.guild;

            if (commandName === 'ppp') {
                if (!esStaff(member)) {
                    return interaction.reply({ content: '❌ Solo el Staff puede utilizar este comando.', ephemeral: true });
                }

                const objetivo = options.getUser('usuario', true);
                const tipoSolicitado = options.getString('tipo', true);
                const detallesPPP = {
                    soporte: { nombre: 'soporte', emoji: '🎫', titulo: 'Ticket de SOPORTE', color: 0xE74C3C },
                    pregunta: { nombre: 'pregunta', emoji: '❓', titulo: 'Ticket de PREGUNTA', color: 0x3498DB },
                    ayuda: { nombre: 'ayuda', emoji: '⚠️', titulo: 'Ticket de AYUDA', color: 0x2ECC71 },
                    reportar: { nombre: 'reportar', emoji: '🚨', titulo: 'Ticket de REPORTE', color: 0x95A5A6 }
                };
                const infoPPP = detallesPPP[tipoSolicitado];
                if (!infoPPP) return interaction.reply({ content: '❌ Tipo de ticket no válido.', ephemeral: true });

                await interaction.deferReply({ ephemeral: true });
                try {
                    const nombreCanal = 'ticket-' + infoPPP.nombre + '-' + contadorSoporte++;
                    const permissionOverwrites = [
                        { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
                        { id: objetivo.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles] },
                        { id: ROLE_MIDDLEMAN_ID, deny: [PermissionFlagsBits.ViewChannel] }
                    ];
                    ROLES_SOPORTE_IDS.forEach(rolId => permissionOverwrites.push({
                        id: rolId,
                        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles]
                    }));

                    const ticketChannel = await guild.channels.create({
                        name: nombreCanal,
                        type: 0,
                        permissionOverwrites
                    });
                    ticketsBD.set(ticketChannel.id, {
                        tipo: infoPPP.nombre,
                        creador: objetivo,
                        reclamadoPor: null,
                        fechaApertura: new Date(),
                        resenaHecha: true,
                        abiertoPor: user
                    });

                    const filaBotonesTicket = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('btn_reclamar').setLabel('Reclamar Ticket').setEmoji('📜').setStyle(BTN_STYLE.SECONDARY),
                        new ButtonBuilder().setCustomId('btn_cerrar').setLabel('Cerrar Ticket').setEmoji('🔒').setStyle(BTN_STYLE.DANGER)
                    );
                    const embedBienvenida = new EmbedBuilder()
                        .setTitle(infoPPP.emoji + ' ' + infoPPP.titulo)
                        .setColor(0xB30609)
                        .setDescription('<@' + objetivo.id + '> abrió un ticket para **' + infoPPP.nombre + '**. Un miembro del staff te atenderá en breve.')
                        .setFooter({ text: 'Sistema de Soporte' })
                        .setTimestamp();
                    const mencionesRoles = ROLES_SOPORTE_IDS.map(id => '<@&' + id + '>').join(' ');
                    await ticketChannel.send({
                        content: '<@' + objetivo.id + '> ' + mencionesRoles,
                        embeds: [embedBienvenida],
                        components: [filaBotonesTicket]
                    });
                    return interaction.editReply({ content: '✅ Ticket de ' + infoPPP.nombre + ' creado en: <#' + ticketChannel.id + '>' });
                } catch (error) {
                    console.error('Error en /ppp:', error);
                    return interaction.editReply({ content: '❌ No se pudo crear el ticket. Revisa los permisos del bot y los registros.' });
                }
            }
    
            if (['panel_postulaciones', 'añadir_rangos', 'eliminar_rangos', 'postulaciones_activas', 'clear_postulaciones_activas'].includes(commandName)) {
                if (!guild) return interaction.reply({ content: 'Este comando solo se puede usar en un servidor.', ephemeral: true });
                const actor = await guild.members.fetch(user.id).catch(() => null);
                if (commandName === 'panel_postulaciones') {
                    if (!esAdminPostulaciones(actor)) return interaction.reply({ content: '❌ Solo administración puede publicar el panel.', ephemeral: true });
                    const colorPanel = obtenerColorPanel(options.getString('color'), 0xF39C12);
                    if (colorPanel === null) return interaction.reply({ content: '❌ Color inválido. Usa HEX de 6 dígitos, por ejemplo `#F39C12`.', ephemeral: true });
                    await channel.send(crearPanelPostulaciones(colorPanel));
                    return interaction.reply({ content: '✅ Panel de postulaciones publicado.', ephemeral: true });
                }
                if (commandName === 'añadir_rangos' || commandName === 'eliminar_rangos') {
                    if (!esAdminPostulaciones(actor)) return interaction.reply({ content: '❌ Solo administrador, co-owner o dueño puede configurar los rangos.', ephemeral: true });
                    const rango = options.getString('rango', true);
                    if (commandName === 'añadir_rangos') {
                        if (rangosPostulacion.includes(rango)) return interaction.reply({ content: `⚠️ **${ROLES_POSTULACION[rango].nombre}** ya está habilitado.`, ephemeral: true });
                        rangosPostulacion = [...rangosPostulacion, rango].sort((a,b) => ORDEN_POSTULACION.indexOf(a)-ORDEN_POSTULACION.indexOf(b));
                        guardarPostulaciones();
                        await logPostulacion(guild, `<@${user.id}> añadió **${ROLES_POSTULACION[rango].nombre}** al stock de postulaciones.`);
                        return interaction.reply({ content: `✅ **${ROLES_POSTULACION[rango].nombre}** fue añadido al stock de postulaciones.`, ephemeral: true });
                    }
                    if (!rangosPostulacion.includes(rango)) return interaction.reply({ content: `⚠️ **${ROLES_POSTULACION[rango].nombre}** no está habilitado actualmente.`, ephemeral: true });
                    rangosPostulacion = rangosPostulacion.filter(r => r !== rango);
                    guardarPostulaciones();
                    await logPostulacion(guild, `<@${user.id}> eliminó **${ROLES_POSTULACION[rango].nombre}** del stock de postulaciones.`);
                    return interaction.reply({ content: `✅ **${ROLES_POSTULACION[rango].nombre}** fue eliminado del stock de postulaciones.`, ephemeral: true });
                }
                if (commandName === 'postulaciones_activas') {
                    if (channel.id !== CANAL_POSTULACIONES_ACTIVAS) return interaction.reply({ content: `❌ Usa este comando en <#${CANAL_POSTULACIONES_ACTIVAS}>.`, ephemeral: true });
                    if (!esAdminPostulaciones(actor)) return interaction.reply({ content: '❌ Solo administración puede consultar postulaciones activas.', ephemeral: true });
                    const rango = options.getString('rango', true);
                    const lista = postulaciones.filter(p => p.guildId === guild.id && p.rango === rango && p.estado === 'activa');
                    if (!lista.length) return interaction.reply({ content: `No hay postulaciones activas para ${ROLES_POSTULACION[rango].nombre}.`, ephemeral: true });
                    let enviadasDM = 0;
                    let fallidasDM = 0;
                    for (const postulacion of lista) {
                        if (await enviarPanelDecisionPostulacion(postulacion)) enviadasDM++;
                        else fallidasDM++;
                    }
                    const pagina = crearPaginaPostulaciones(lista, rango, 0);
                    return interaction.reply({
                        content: `Postulaciones pendientes: **${lista.length}** · Página **1/${pagina.totalPaginas}**.\nPaneles enviados al responsable <@${USUARIO_DECISION_POSTULACIONES_ID}>: **${enviadasDM}**.${fallidasDM ? ` No se pudieron enviar **${fallidasDM}** paneles; revisa que el usuario tenga los mensajes privados habilitados.` : ''}`,
                        embeds: pagina.embeds,
                        components: pagina.components,
                        ephemeral: true
                    });
                }
                if (commandName === 'clear_postulaciones_activas') {
                    if (!esAdminPostulaciones(actor)) return interaction.reply({ content: '❌ Solo administrador, co-owner o dueño puede borrar las postulaciones.', ephemeral: true });
                    const cantidadAnterior = postulaciones.length;
                    postulaciones = [];
                    guardarPostulaciones();
                    await logPostulacion(guild, `<@${user.id}> reinició el registro de postulaciones y eliminó **${cantidadAnterior}** postulación(es).`);
                    return interaction.reply({ content: `🧹 Se borraron **${cantidadAnterior}** postulaciones. El contador quedó en **0**. El stock de rangos habilitados se mantiene igual.`, ephemeral: true });
                }
            }
            if (commandName === 'cmds') {
                const sub = options.getSubcommand(true);
                if (sub !== 'postulaciones') return interaction.reply({ content: 'Usa `/cmds postulaciones`.', ephemeral: true });
                return interaction.reply({ embeds: [new EmbedBuilder().setTitle('Comandos de postulaciones').setColor(0xF39C12).setDescription('`/panel_postulaciones` — publica el panel con el GIF de Halloween.\n`/añadir_rangos rango` — añade un rango al stock mediante opciones.\n`/eliminar_rangos rango` — elimina un rango del stock mediante opciones.\n`/postulaciones_activas rango` — consulta postulaciones pendientes en páginas de hasta 10; la administración puede aceptar o rechazar desde el registro.\n`/clear_postulaciones_activas` — elimina todas las postulaciones registradas y deja el contador en 0; solo administración.\n\nPor defecto, los miembros avanzan un rango por jerarquía. Quienes tengan el rol especial configurado pueden postularse a cualquier rango habilitado.')], ephemeral: true });
            }
    
            const nombresModeracion = ['advertir','sancion','historial','kick','ban','timeout','quitar_sancion','caso','limpiar','comandos'];
            if (nombresModeracion.includes(commandName)) {
                const actorMember = guild ? await guild.members.fetch(user.id).catch(() => null) : null;
                const datos = {};
                if (['advertir','sancion','kick','ban','timeout'].includes(commandName)) {
                    datos.usuario = options.getUser('usuario', true);
                    datos.motivo = options.getString('motivo', true);
                    if (['sancion','timeout'].includes(commandName)) datos.duracion = options.getString('duracion', true);
                } else if (commandName === 'historial') datos.usuario = options.getUser('usuario', true);
                else if (commandName === 'caso') datos.id = options.getString('id', true);
                else if (commandName === 'quitar_sancion') {
                    datos.id = options.getString('caso', true);
                    datos.motivo = options.getString('motivo', true);
                } else if (commandName === 'limpiar') datos.cantidad = options.getInteger('cantidad', true);
                else if (commandName === 'comandos') datos.subcomando = options.getSubcommand(true);
                return ejecutarModeracion(commandName, datos, {
                    guild, user, member: actorMember, channel, deferred: interaction.deferred, replied: interaction.replied,
                    reply: interaction.reply.bind(interaction), followUp: interaction.followUp.bind(interaction), editReply: interaction.editReply.bind(interaction)
                }, true);
            }
    
            // ====================================================
            // COMANDOS BRAINROT Y REGLAS
            // ====================================================
    
            if (commandName === 'comandos') {
                return interaction.reply({
                    embeds: [new EmbedBuilder()
                        .setColor(0xB30609)
                        .setTitle('Comandos disponibles')
                        .setDescription(
                            '`/Value_brainrot` — consulta precios de brainrots en CLP o USD.\n`/precios` — muestra el panel de precios de Brainrots.'
                        )
                        .setImage(GIF_COMANDOS)]
                });
            }

            if (commandName === 'precios') {
                return interaction.reply({
                    embeds: [new EmbedBuilder()
                        .setColor(0xB30609)
                        .setTitle('Precios de Brainrots')
                        .setDescription('> Si hay fallos - Precios muy altos-bajos, comunicarle a Guti o sacar ticket de soporte. \n\nUsa **`/Value_brainrot`** para abrir el menú de consulta y seleccionar la moneda y el Brainrot.')
                        .setImage(GIF_PRECIOS)
                        .setFooter({ text: 'The Galactics • Sistema de precios' })]
                });
            }
    
            if (commandName === 'registro') {
                const ticket = options.getChannel('ticket', true);
                const resultado = options.getString('resultado', true);
                const relato = options.getString('relato', true).trim();
                const motivo = options.getString('motivo', true).trim();
    
                // Solo se permite registrar desde el canal designado, pero el registro
                // se basa en el ticket seleccionado por el Middleman.
                if (channel.id !== CANAL_REGISTROS_MIDDLEMAN) {
                    return interaction.reply({ content: `Por seguridad, usa /registro en <#${CANAL_REGISTROS_MIDDLEMAN}>.`, ephemeral: true });
                }
    
                const datosTicket = ticketsBD.get(ticket.id);
                if (!ticket.name.startsWith('ticket-') || !datosTicket || datosTicket.tipo !== 'middleman') {
                    return interaction.reply({ content: '❌ No encuentro los datos de ese ticket. Selecciona un ticket de Middleman activo que el bot haya creado y que no se haya perdido por reiniciar el bot.', ephemeral: true });
                }
    
                if (!esStaff(member) || !datosTicket.reclamadoPor || datosTicket.reclamadoPor.id !== user.id) {
                    return interaction.reply({ content: '❌ Solo el Middleman que reclamó ese ticket puede registrar su experiencia.', ephemeral: true });
                }
    
                const creador = datosTicket.creador;
                const compradorVendedor = datosTicket.usuarioAñadido;
                if (!creador || !compradorVendedor || creador.id === compradorVendedor.id) {
                    return interaction.reply({ content: '❌ No puedo identificar a los dos involucrados. Comprueba que el ticket tenga creador y que el Middleman haya usado /añadir para agregar al otro involucrado.', ephemeral: true });
                }
    
                const registroEmbed = new EmbedBuilder()
                    .setTitle(`📋 Registro Middleman: ${resultado}`)
                    .setColor(0xB30609)
                    .addFields(
                        { name: '🎫 Ticket', value: `<#${ticket.id}>`, inline: false },
                        { name: '👤 Involucrado 1 (creador del ticket)', value: `${creador} (\`${creador.id}\`)`, inline: true },
                        { name: '👤 Involucrado 2 (añadido al ticket)', value: `${compradorVendedor} (\`${compradorVendedor.id}\`)`, inline: true },
                        { name: '🤝 Middleman que atendió', value: `${user} (\`${user.id}\`)`, inline: false },
                        { name: '📝 Relato', value: relato.slice(0, 1024) || 'Sin relato', inline: false },
                        { name: '📌 Motivo', value: motivo.slice(0, 1024) || 'Sin motivo', inline: false },
                        { name: '📅 Fecha', value: new Date().toLocaleString('es-CL', { timeZone: 'America/Santiago' }), inline: true }
                    )
                    .setFooter({ text: 'Registro creado por el Middleman que atendió el ticket' });
    
                await interaction.reply({ embeds: [registroEmbed], allowedMentions: { parse: [] } });
                return;
            }
    
            if (commandName === 'value_brainrot') {
                return interaction.reply({
                    ephemeral: true,
                    embeds: [new EmbedBuilder().setTitle('Valor de Brainrots').setDescription('Selecciona la moneda para consultar los precios.')],
                    components: [new ActionRowBuilder().addComponents(crearMenuMoneda(user.id))]
                });
            }
    
            if (commandName === 'reglas') {
                if (channel.id !== CANAL_REGLAS) {
                    return interaction.reply({content: `Usa este comando en <#${CANAL_REGLAS}>.`, ephemeral: true});
                }
                const color = obtenerColorPanel(options.getString('color'), 0x5865F2);
                if (color === null) {
                    return interaction.reply({content: '❌ Color inválido. Usa HEX de 6 dígitos, por ejemplo `#8A2BE2`.', ephemeral: true});
                }
                const colorHex = color.toString(16).padStart(6, '0').toUpperCase();
                return interaction.reply({
                    embeds: [crearMenuReglasEmbed(color)],
                    components: [new ActionRowBuilder().addComponents(crearMenuReglas(colorHex))]
                });
            }
    
            // ====================================================
            // PANEL MIDDLEMAN
            // ====================================================
    
            if (commandName === 'panel_middleman') {
    
                if (
                    !member.permissions.has(
                        PermissionFlagsBits.Administrator
                    )
                ) {
    
                    return interaction.reply({
                        content: '❌ Solo administradores.',
                        ephemeral: true
                    });
    
                }
    
                const colorPanel = obtenerColorPanel(options.getString('color'), 0x00BFFF);
                if (colorPanel === null) {
                    return interaction.reply({ content: '❌ Color inválido. Usa HEX de 6 dígitos, por ejemplo `#00BFFF`.', ephemeral: true });
                }
    
                const embedPanel = new EmbedBuilder()
                    .setTitle('🤝 Servicio Oficial de Middleman')
                    .setColor(0xB30609)
                    .setImage(GIF_PANEL_MIDDLEMAN)
                    .setDescription(
                        '¿Quieres hacer tus trades, ventas, pvps, confiables pero no sabes como?, pues nosotros tenemos un equipo de intermediarios que te ayudará en todo lo necesario para que tus trades, ventas y pvps sean 100% legales. Están 100% recomendados por la comunidad. Los intermediarios, más conocidos como middleman, estarán siempre disponibles cuando necesites ayuda.\n\n' +
                        'Haz clic en el botón para solicitar un **Middleman** oficial para tu transacción.'
                    )
                    .setFooter({
                        text: 'Sistema de Tickets'
                    })
                    .setTimestamp();
    
                const filaBoton =
                    new ActionRowBuilder().addComponents(
    
                        new ButtonBuilder()
                            .setCustomId('ticket_middleman')
                            .setLabel('middleman')
                            .setEmoji('🎟️')
                            .setStyle(BTN_STYLE.SUCCESS)
    
                    );
    
                await interaction.channel.send({
                    embeds: [embedPanel],
                    components: [filaBoton]
                });
    
                return interaction.reply({
                    content: '✅ Panel enviado correctamente.',
                    ephemeral: true
                });
            }
    
            // ====================================================
            // PANEL SOPORTE
            // ====================================================
    
            if (commandName === 'panel_soporte') {
    
                if (
                    !member.permissions.has(
                        PermissionFlagsBits.Administrator
                    )
                ) {
    
                    return interaction.reply({
                        content: '❌ Solo administradores.',
                        ephemeral: true
                    });
    
                }
    
                const colorPanel = obtenerColorPanel(options.getString('color'), 0x8000FF);
                if (colorPanel === null) {
                    return interaction.reply({ content: '❌ Color inválido. Usa HEX de 6 dígitos, por ejemplo `#8000FF`.', ephemeral: true });
                }
    
                const embedSoporte = new EmbedBuilder()
                    .setTitle('🛠️ Centro de Soporte y Atención')
                    .setColor(0xB30609)
                    .setImage(GIF_PANEL_SOPORTE)
                    .setDescription(
                        '¡Hola! ¿Te gustaría solucionar algún problema, resolver alguna pregunta o reportar algo? Te invito a abrir un ticket de soporte para que nuestro equipo de staff te ayude.\n\n' +
                        'Recuerda que el staff siempre intentará estar a disposición para ayudar a todos los miembros que lo necesiten. También pedimos no abrir un ticket sin razón o para molestar. Los miembros del staff darán lo mejor para mantener un excelente ambiente entre todos.\n\n' +
                        'Esperamos que le hayas prestado atención a esto. Si deseas abrir un ticket, ¡te invitamos a seleccionarlo abajo!'
                    )
                    .setFooter({
                        text: 'Sistema de Soporte'
                    })
                    .setTimestamp();
    
                const filaBotonesSoporte =
                    new ActionRowBuilder().addComponents(
    
                        new ButtonBuilder()
                            .setCustomId('ticket_soporte')
                            .setLabel('soporte')
                            .setEmoji('🎟️')
                            .setStyle(BTN_STYLE.DANGER),
    
                        new ButtonBuilder()
                            .setCustomId('ticket_pregunta')
                            .setLabel('pregunta')
                            .setEmoji('👀')
                            .setStyle(BTN_STYLE.PRIMARY),
    
                        new ButtonBuilder()
                            .setCustomId('ticket_ayuda')
                            .setLabel('ayuda')
                            .setEmoji('⚠️')
                            .setStyle(BTN_STYLE.SUCCESS),
    
                        new ButtonBuilder()
                            .setCustomId('ticket_reportar')
                            .setLabel('reportar')
                            .setEmoji('❌')
                            .setStyle(BTN_STYLE.DANGER)
    
                    );
    
                await interaction.channel.send({
                    embeds: [embedSoporte],
                    components: [filaBotonesSoporte]
                });
    
                return interaction.reply({
                    content: '✅ Panel de soporte enviado correctamente.',
                    ephemeral: true
                });
            }
    
            // ====================================================
            // AÑADIR
            // ====================================================
    
            if (commandName === 'añadir') {
    
                const esTicket =
                    channel.name.startsWith('ticket-') ||
                    ticketsBD.has(channel.id);
    
                if (!esTicket) {
    
                    return interaction.reply({
                        content:
                            '❌ Este comando solo funciona dentro de un ticket activo.',
                        ephemeral: true
                    });
    
                }
    
                if (!esStaff(member)) {
    
                    return interaction.reply({
                        content:
                            '❌ Solo un **Middleman o superior** puede añadir usuarios al ticket.',
                        ephemeral: true
                    });
    
                }
    
                const usuarioAAñadir =
                    options.getUser('usuario');
    
                try {
    
                    await channel.permissionOverwrites.edit(
                        usuarioAAñadir.id,
                        {
                            ViewChannel: true,
                            SendMessages: true,
                            AttachFiles: true
                        }
                    );
    
                    const datosTicket = ticketsBD.get(channel.id);
                    if (datosTicket) {
                        datosTicket.usuarioAñadido = usuarioAAñadir;
                        datosTicket.usuarioAñadidoPor = user;
                    }
    
                    return interaction.reply({
                        content:
                            '✅ <@' +
                            usuarioAAñadir.id +
                            '> ha sido añadido al ticket.'
                    });
    
                } catch (err) {
    
                    console.error(err);
    
                    return interaction.reply({
                        content:
                            '❌ Error al intentar dar permisos al usuario.',
                        ephemeral: true
                    });
    
                }
            }
    
            // ====================================================
            // FORCE TICKET
            // ====================================================
    
            if (commandName === 'force_ticket') {
    
                const datos =
                    ticketsBD.get(channel.id);
    
                const esCanalTicket =
                    channel.name.startsWith('ticket-') ||
                    !!datos;
    
                if (!esCanalTicket) {
    
                    return interaction.reply({
                        content:
                            '❌ Este comando solo se puede usar dentro de un canal de ticket.',
                        ephemeral: true
                    });
    
                }
    
                if (!esStaff(member)) {
    
                    return interaction.reply({
                        content:
                            '❌ Solo el Staff o Administradores pueden forzar el cierre de un ticket.',
                        ephemeral: true
                    });
    
                }
    
                await interaction.reply({
                    content:
                        '⚠️ **Cierre forzado iniciado.** Guardando log y borrando canal en 5 segundos...'
                });
    
                const creadorMencion =
                    datos && datos.creador
                        ? '<@' + datos.creador.id + '>'
                        : 'Desconocido';
    
                const atendidoMencion =
                    datos && datos.reclamadoPor
                        ? '<@' + datos.reclamadoPor.id + '>'
                        : 'Sin reclamar';
    
                const fechaApertura =
                    datos && datos.fechaApertura
                        ? formatearFecha(datos.fechaApertura)
                        : 'Desconocida';
    
                const embedLog =
                    new EmbedBuilder()
                        .setTitle(
                            '📋 Log - ' +
                            channel.name +
                            ' (Cierre Forzado)'
                        )
                        .setColor(0xB30609)
                        .addFields(
    
                            {
                                name: '👤 Creador',
                                value: creadorMencion,
                                inline: true
                            },
    
                            {
                                name: '📌 Atendido por',
                                value: atendidoMencion,
                                inline: true
                            },
    
                            {
                                name: '🔒 Cerrado por',
                                value:
                                    '<@' +
                                    user.id +
                                    '> (Forzado)',
                                inline: true
                            },
    
                            {
                                name: '🕒 Creado',
                                value: fechaApertura,
                                inline: false
                            },
    
                            {
                                name: '⏰ Cerrado',
                                value:
                                    formatearFecha(new Date()),
                                inline: false
                            }
    
                        )
                        .setFooter({
                            text:
                                'Ticket cerrado mediante /force_ticket'
                        })
                        .setTimestamp();
    
                const canalLogs =
                    guild.channels.cache.get(CANAL_LOGS_ID);
    
                if (canalLogs) {
    
                    const transcript = await crearTranscriptTicket(channel);
                    await canalLogs.send({
                        embeds: [embedLog],
                        files: [transcript]
                    });
    
                }
    
                setTimeout(
                    async function() {
    
                        ticketsBD.delete(channel.id);
    
                        await channel
                            .delete()
                            .catch(function() {});
    
                    },
                    5000
                );
    
                return;
            }
    
            // ====================================================
            // SPIN
            // ====================================================
    
            if (commandName === 'spin') {
    
                const esPerdonado =
                    Math.random() < 0.5;
    
                const resultado =
                    esPerdonado
                        ? 'PERDONADO 🟢'
                        : 'NO PERDONADO 🔴';
    
                const embedRuleta =
                    new EmbedBuilder()
                        .setTitle('🎰 Ruleta del Perdón')
                        .setColor(0xB30609)
                        .setDescription(
                            '**Juzgando a:** ' +
                            '<@' +
                            user.id +
                            '>\n\n' +
                            '**Resultado:** ' +
                            resultado
                        );
    
                return interaction.reply({
                    embeds: [embedRuleta]
                });
            }
    
            // ====================================================
            // RESEÑAR
            // ====================================================
    
            if (commandName === 'reseñar') {
    
                const datos =
                    ticketsBD.get(channel.id);
    
                const esCanalTicket =
                    channel.name.startsWith(
                        'ticket-middleman-'
                    ) ||
                    !!datos;
    
                if (!esCanalTicket) {
    
                    return interaction.reply({
                        content:
                            '❌ Este comando solo se puede utilizar dentro de un ticket activo de Middleman.',
                        ephemeral: true
                    });
    
                }
    
                if (datos && datos.tipo !== 'middleman') {
    
                    return interaction.reply({
                        content:
                            '❌ Las reseñas solo pueden hacerse en tickets de Middleman.',
                        ephemeral: true
                    });
    
                }
    
                const objetivo =
                    options.getUser('usuario');
    
                const origen =
                    '🎟️ Ticket';
    
                if (
                    datos &&
                    datos.reclamadoPor &&
                    objetivo.id !== datos.reclamadoPor.id
                ) {
    
                    return interaction.reply({
                        content:
                            '❌ Solo puedes reseñar al Middleman asignado: <@' +
                            datos.reclamadoPor.id +
                            '>.',
                        ephemeral: true
                    });
    
                }
    
                if (
                    datos &&
                    user.id !== datos.creador.id
                ) {
    
                    return interaction.reply({
                        content:
                            '❌ Solo el creador del ticket puede hacer la reseña.',
                        ephemeral: true
                    });
    
                }
    
                if (
                    datos &&
                    datos.resenaHecha
                ) {
    
                    return interaction.reply({
                        content:
                            '❌ Ya has registrado tu reseña para este ticket.',
                        ephemeral: true
                    });
    
                }
    
                // También comprueba reseñas guardadas, incluso después de reiniciar el bot.
                const ticketIdResena = channel.id;
                const reseñaDuplicada = Array.from(resenasBD.values())
                    .flat()
                    .some((resena) =>
                        resena.ticketId === ticketIdResena &&
                        resena.autorId === user.id
                    );
    
                if (reseñaDuplicada) {
                    return interaction.reply({
                        content: '❌ Ya has registrado tu reseña para este ticket.',
                        ephemeral: true
                    });
                }
    
                const estrellas =
                    options.getInteger('estrellas');
    
                const comentario =
                    options.getString('comentario') ||
                    'Sin comentario.';
    
                if (!resenasBD.has(objetivo.id)) {
    
                    resenasBD.set(
                        objetivo.id,
                        []
                    );
    
                }
    
                resenasBD
                    .get(objetivo.id)
                    .push({
    
                        autorId: user.id,
                        estrellas: estrellas,
                        comentario: comentario,
                        tipoOrigen: origen,
                        ticketId: channel.id,
                        fecha: new Date().toISOString()
    
                    });
    
                try {
                    guardarResenas();
                } catch (error) {
                    const reseñasUsuario = resenasBD.get(objetivo.id) || [];
                    const indice = reseñasUsuario.findIndex((resena) =>
                        resena.ticketId === channel.id && resena.autorId === user.id
                    );
                    if (indice !== -1) reseñasUsuario.splice(indice, 1);
                    if (reseñasUsuario.length === 0) resenasBD.delete(objetivo.id);
                    console.error('❌ Error guardando reseña:', error);
                    return interaction.reply({
                        content: '❌ No se pudo guardar la reseña en el archivo. Inténtalo de nuevo.',
                        ephemeral: true
                    });
                }
    
                if (datos) {
    
                    datos.resenaHecha = true;
    
                }
    
                const estrellasStr =
                    '⭐'.repeat(estrellas);
    
                const embedResena =
                    new EmbedBuilder()
                        .setTitle(
                            '<a:emoji_2:1558215836198633572> Reseña Guardada (' +
                            origen +
                            ')'
                        )
                        .setColor(0xB30609)
                        .setDescription(
                            '**<a:arrow_blue:1563954308637007934> Cliente:** <@' +
                            user.id +
                            '>\n' +
                            '**<:middleman:1534930961249341480> Middleman Reseñado:** <@' +
                            objetivo.id +
                            '>\n' +
                            '**<a:gift:1563954300382871652> Calificación:** ' +
                            estrellasStr +
                            ' (' +
                            estrellas +
                            '/5)\n' +
                            '**<:organizador:1534930538320629982>  Comentario:** ' +
                            comentario
                        )
                        .setTimestamp();
    
                return interaction.reply({
                    embeds: [embedResena]
                });
            }
    
            // ====================================================
            // RESEÑAS
            // ====================================================
    
            if (commandName === 'reseñas') {
    
                if (
                    channel.id !== CANAL_RESENAS_ID
                ) {
    
                    return interaction.reply({
                        content:
                            '❌ Usa este comando únicamente en <#' +
                            CANAL_RESENAS_ID +
                            '>.',
                        ephemeral: true
                    });
    
                }
    
                const usuario =
                    options.getUser('usuario');
    
                const lista =
                    resenasBD.get(usuario.id) || [];
    
                if (lista.length === 0) {
    
                    return interaction.reply({
                        content:
                            'ℹ️ El usuario <@' +
                            usuario.id +
                            '> aún no tiene reseñas.'
                    });
    
                }
    
                const promedio =
                    (
                        lista.reduce(
                            function(acc, r) {
                                return acc + r.estrellas;
                            },
                            0
                        ) /
                        lista.length
                    ).toFixed(1);
    
                let texto = '';
    
                lista
                    .slice(-10)
                    .forEach(function(r, i) {
    
                        const tagOrigen =
                            r.tipoOrigen ||
                            '⭐ General';
    
                        const autorResena = r.autorId
                            ? '<@' + r.autorId + '>'
                            : 'Registro histórico recuperado (autor no disponible)';
                        texto +=
                            '**' +
                            (i + 1) +
                            '.** [' +
                            tagOrigen +
                            '] Por ' +
                            autorResena +
                            ' - ' +
                            '⭐'.repeat(r.estrellas) +
                            '\n> *' +
                            (r.comentario || 'Detalle original no disponible.') +
                            '*\n\n';
    
                    });
    
                const embedHistorial =
                    new EmbedBuilder()
                        .setTitle(
                            '⭐ Historial Global de Reseñas - ' +
                            usuario.username
                        )
                        .setColor(0xB30609)
                        .setThumbnail(
                            usuario.displayAvatarURL({
                                dynamic: true
                            })
                        )
                        .setDescription(
                            '**Promedio Global:** ' +
                            promedio +
                            ' / 5.0 ⭐\n' +
                            '**Total de Reseñas:** ' +
                            lista.length +
                            '\n\n' +
                            texto
                        )
                        .setFooter({
                            text:
                                'Reseñas consolidadas de Tickets y Subastas'
                        })
                        .setTimestamp();
    
                return interaction.reply({
                    embeds: [embedHistorial]
                });
            }
    
            // ====================================================
            // REPUNTUACIONES
            // ====================================================
    
            if (
                commandName === 'repuntuaciones'
            ) {
    
                if (
                    resenasBD.size === 0
                ) {
    
                    return interaction.reply({
                        content:
                            'ℹ️ Aún no hay reseñas registradas en la base de datos.'
                    });
    
                }
    
                const listaUsuarios = [];

                // Incluye a todos los usuarios con reseñas registradas,
                // aunque ya no tengan actualmente el rol Middleman.
                for (const [usuarioId, lista] of resenasBD.entries()) {
                    const total = lista.length;
                    if (total === 0) continue;

                    const promedio = lista.reduce(
                        function(acc, r) {
                            return acc + r.estrellas;
                        },
                        0
                    ) / total;

                    listaUsuarios.push({
                        usuarioId: usuarioId,
                        promedio: promedio,
                        total: total
                    });
                }
    
                listaUsuarios.sort(
                    function(a, b) {
    
                        if (
                            b.promedio !==
                            a.promedio
                        ) {
    
                            return (
                                b.promedio -
                                a.promedio
                            );
    
                        }
    
                        return (
                            b.total -
                            a.total
                        );
    
                    }
                );
    
                if (listaUsuarios.length === 0) {
                    return interaction.reply({
                        content: 'ℹ️ Aún no hay reseñas registradas en la base de datos.'
                    });
                }

                const medallas =
                    ['🥇', '🥈', '🥉'];
    
                let descripcionTop = '';
    
                const top10 =
                    listaUsuarios.slice(0, 10);
    
                top10.forEach(
                    function(item, index) {
    
                        const emojiMedalla =
                            medallas[index] ||
                            '🎖️';
    
                        const promFormat =
                            item.promedio.toFixed(1);
    
                        descripcionTop +=
                            emojiMedalla +
                            ' **#' +
                            (index + 1) +
                            '** <@' +
                            item.usuarioId +
                            '>\n' +
                            '> **Calificación:** ' +
                            promFormat +
                            ' / 5.0 ⭐ | **Reseñas:** ' +
                            item.total +
                            '\n\n';
    
                    }
                );
    
                const embedTop =
                    new EmbedBuilder()
                        .setTitle(
                            '<a:lightbluepasdasrd:1570855097292820632> Top 10 Mejores Reseñados y Puntuaciones'
                        )
                        .setColor(0xB30609)
                        .setDescription(
                            descripcionTop
                        )
                        .setFooter({
                            text:
                                'Tabla de Clasificación de Middlemans y Staff'
                        })
                        .setTimestamp();
    
                return interaction.reply({
                    embeds: [embedTop]
                });
            }
        }
    
        if (interaction.isModalSubmit() && interaction.customId === 'codigo:auto:modal') {
            if (!interaction.guild || !interaction.channel?.isTextBased()) {
                return interaction.reply({ content: 'Usa este comando dentro de un canal de texto del servidor.', ephemeral: true });
            }
            const texto = interaction.fields.getTextInputValue('partes');
            // Cada línea no vacía representa una palabra/parte del código.
            const partes = texto.split(/\\r?\\n/).map(linea => linea.trim()).filter(Boolean);
            if (!partes.length) {
                return interaction.reply({ content: 'No detecté palabras. Escribe una palabra en cada línea.', ephemeral: true });
            }
            if (partes.length > 100) {
                return interaction.reply({ content: 'El máximo es de 100 palabras, una por línea.', ephemeral: true });
            }
            if (partes.some(palabra => /\\s/.test(palabra))) {
                return interaction.reply({ content: 'Cada línea debe contener una sola palabra, sin espacios.', ephemeral: true });
            }
            const canalDestino = interaction.channel;
            const codigoActivo = codigos.find(c => c.guildId === interaction.guildId && c.canalId === canalDestino.id && c.estado === 'activo');
            if (codigoActivo) {
                return interaction.reply({ content: 'Ya hay un código en curso en este canal. Espera a que termine antes de crear otro.', ephemeral: true });
            }
            const pendientesAntiguos = codigos.filter(c => c.guildId === interaction.guildId && c.canalId === canalDestino.id && c.estado === 'pendiente');
            if (pendientesAntiguos.length) {
                const idsPendientes = new Set(pendientesAntiguos.map(c => c.id));
                codigos = codigos.filter(c => !idsPendientes.has(c.id));
            }
            const codigo = {
                id: require('crypto').randomUUID().slice(0, 10),
                guildId: interaction.guildId,
                canalId: canalDestino.id,
                creadorId: interaction.user.id,
                palabras: partes,
                estado: 'pendiente',
                creado: Date.now(),
                indice: 0,
                mensajesBot: []
            };
            codigos.push(codigo);
            guardarCodigos();
            return interaction.reply({
                embeds: [embedCodigo(codigo)],
                components: componentesEditorCodigo(codigo),
                ephemeral: true
            });
        }

        if (interaction.isModalSubmit() && interaction.customId.startsWith('codigo:modal:')) {
            const [, , codigoId, indiceTexto] = interaction.customId.split(':');
            const codigo = codigos.find(c => c.id === codigoId);
            if (!codigo || codigo.estado !== 'pendiente') return interaction.reply({ content: 'Este código ya no se puede editar.', ephemeral: true });
            if (interaction.user.id !== codigo.creadorId) return interaction.reply({ content: 'Este panel no te pertenece.', ephemeral: true });
            const indice = Number(indiceTexto);
            const palabra = interaction.fields.getTextInputValue('palabra').trim();
            if (!palabra || /\\s/.test(palabra)) return interaction.reply({ content: 'Escribe una sola palabra, sin espacios.', ephemeral: true });
            codigo.palabras[indice] = palabra;
            guardarCodigos();
            return interaction.update({
                embeds: [embedCodigo(codigo)],
                components: componentesEditorCodigo(codigo)
            });
        }

        if (interaction.isModalSubmit() && interaction.customId.startsWith('postulacion:respuesta:')) {
            const rango = interaction.customId.split(':')[2];
            const respuesta = interaction.fields.getTextInputValue('respuesta').trim();
            if (!ROLES_POSTULACION[rango] || !rangosPostulacion.includes(rango)) return interaction.reply({ content: 'Ese rango ya no está habilitado. Vuelve a iniciar la postulación.', ephemeral: true });
            const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
            if (!rangosPermitidosPara(member).includes(rango)) return interaction.reply({ content: 'Tu rango cambió o ya no cumples los requisitos para postularte.', ephemeral: true });
            const token = crypto.randomUUID();
            postulacionesPendientes.set(token, { guildId: interaction.guildId, usuarioId: interaction.user.id, usuarioNombre: interaction.user.tag, rango, respuesta, creado: Date.now() });


            const fila = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`postulacion:confirmar:${token}`).setLabel('Enviar respuestas').setStyle(3),
                new ButtonBuilder().setCustomId(`postulacion:editar:${token}`).setLabel('Volver a responder').setStyle(1),
                new ButtonBuilder().setCustomId(`postulacion:cancelar:${token}`).setLabel('Cancelar').setStyle(4)
            );
            return interaction.reply({ content: `**Rango:** ${ROLES_POSTULACION[rango].nombre}\n**¿Por qué te quieres postular?**\n${respuesta}\n\nRevisa tu respuesta y elige **Enviar respuestas** para registrar la postulación.`, components: [fila], ephemeral: true });
        }
    
        // ========================================================
        // MENÚS DESPLEGABLES: REGLAS Y VALORES BRAINROT
        // ========================================================
    
        if (interaction.isStringSelectMenu()) {
            if (interaction.customId.startsWith('codigo:parte:')) {
                const codigoId = interaction.customId.split(':')[2];
                const codigo = codigos.find(c => c.id === codigoId);
                if (!codigo || codigo.estado !== 'pendiente') return interaction.reply({ content: 'Este editor ya no está disponible.', ephemeral: true });
                if (interaction.user.id !== codigo.creadorId) return interaction.reply({ content: 'Este panel no te pertenece.', ephemeral: true });
                const indice = Number(interaction.values[0]) - 1;
                if (!Number.isInteger(indice) || indice < 0 || indice >= codigo.palabras.length) return interaction.reply({ content: 'Parte no válida.', ephemeral: true });
                return interaction.showModal(modalParteCodigo(codigo, indice));
            }

            const customId = interaction.customId;
    
            if (customId === 'reglas_menu_publico' || customId === 'reglas_privado' ||
                customId.startsWith('reglas_menu_publico_') || customId.startsWith('reglas_privado_')) {
                const esMenuPublico = customId === 'reglas_menu_publico' || customId.startsWith('reglas_menu_publico_');
                const colorTexto = customId.split('_').slice(esMenuPublico ? 3 : 2).join('_') || '5865F2';
                const color = obtenerColorPanel(colorTexto, 0x5865F2) ?? 0x5865F2;
                const colorHex = color.toString(16).padStart(6, '0').toUpperCase();
                const categoria = interaction.values[0];
                const embed = categoria === 'general'
                    ? crearReglasGeneralesEmbed(color)
                    : categoria === 'middleman'
                        ? crearReglasMiddlemanEmbed(color)
                        : crearReglasSancionesEmbed(color);
                const components = [new ActionRowBuilder().addComponents(crearMenuReglasPrivado(colorHex))];
                if (esMenuPublico) {
                    return interaction.reply({embeds: [embed], components, ephemeral: true});
                }
                return interaction.update({embeds: [embed], components});
            }
    
            if (customId.startsWith('brainrot_currency_')) {
                const ownerId = customId.slice('brainrot_currency_'.length);
                if (interaction.user.id !== ownerId) {
                    return interaction.reply({content: 'Este menú no te pertenece.', ephemeral: true});
                }
                const moneda = interaction.values[0];
                return interaction.update({
                    embeds: [new EmbedBuilder().setTitle('Selecciona un Brainrot').setDescription(`Selecciona un brainrot para ver el precio en ${moneda}.`)],
                    components: [new ActionRowBuilder().addComponents(crearMenuBrainrots(ownerId, moneda))]
                });
            }
    
            if (customId.startsWith('brainrot_select_')) {
                const partes = customId.split('_');
                const ownerId = partes[2];
                const moneda = partes[3];
                if (interaction.user.id !== ownerId) {
                    return interaction.reply({content: 'Este menú no te pertenece.', ephemeral: true});
                }
                const nombre = interaction.values[0];
                const files = obtenerArchivosBrainrot(nombre);
                return interaction.update({
                    embeds: [crearEmbedBrainrot(nombre, moneda)],
                    components: [new ActionRowBuilder().addComponents(crearMenuBrainrots(ownerId, moneda))],
                    files
                });
            }
        }
    
        // ========================================================
        // BOTONES
        // ========================================================
    
        if (interaction.isButton()) {
    
            const customId = interaction.customId;
            const guild = interaction.guild;
            const user = interaction.user;
            const channel = interaction.channel;
            const member = interaction.member;

            if (customId.startsWith('ver_tickets_staff:') || customId.startsWith('ver_tickets_mm:')) {
                const [tipo, objetivoId] = customId.split(':');
                const esStaffAutorizado = member?.permissions?.has(PermissionFlagsBits.Administrator) ||
                    ROLES_STAFF_IDS.some(id => member?.roles?.cache?.has(id));
                if (tipo === 'ver_tickets_staff' && !esStaffAutorizado) {
                    return interaction.reply({ content: '❌ Solo el Staff autorizado puede consultar los tickets reclamados por Staff.', ephemeral: true });
                }
                const datos = tipo === 'ver_tickets_staff' ? ticketsStaffReclamadosBD : ticketsReclamadosBD;
                const titulo = tipo === 'ver_tickets_staff' ? 'Tickets Staff reclamados' : 'Tickets Middleman reclamados';
                const cantidad = datos.get(objetivoId) || 0;
                return interaction.update({
                    content: `📊 **${titulo}** de <@${objetivoId}>: **${cantidad}** tickets reclamados.`,
                    components: []
                });
            }
    
            if (customId.startsWith('codigo:cancelar:')) {
                const codigoId = customId.split(':')[2];
                const codigo = codigos.find(c => c.id === codigoId);
                if (!codigo) return interaction.update({ content: 'Este código ya no existe.', embeds: [], components: [] });
                if (codigo.creadorId !== user.id) return interaction.reply({ content: 'Este panel no te pertenece.', ephemeral: true });
                if (codigo.estado !== 'pendiente') return interaction.reply({ content: 'Este código ya no se puede cancelar.', ephemeral: true });
                codigos = codigos.filter(c => c.id !== codigoId);
                guardarCodigos();
                return interaction.update({ content: 'Configuración del código cancelada.', embeds: [], components: [] });
            }

            if (customId.startsWith('codigo:iniciar:')) {
                const codigoId = customId.split(':')[2];
                const codigo = codigos.find(c => c.id === codigoId);
                if (!codigo) return interaction.reply({ content: 'Este código ya no está disponible.', ephemeral: true });
                if (codigo.creadorId !== user.id) return interaction.reply({ content: 'Este panel no te pertenece.', ephemeral: true });
                if (codigo.estado !== 'pendiente' || !codigo.palabras.every(p => String(p || '').trim())) {
                    return interaction.reply({ content: 'Completa todas las partes antes de iniciar.', ephemeral: true });
                }
                await interaction.update({ content: 'Código iniciado.', embeds: [], components: [] });
                const canalCodigo = await client.channels.fetch(codigo.canalId).catch(() => null);
                if (!canalCodigo?.isTextBased()) {
                    codigo.estado = 'error';
                    guardarCodigos();
                    return;
                }
                await canalCodigo.send({
                    content: `**Código iniciado por <@${codigo.creadorId}>**\n-# **Cómo jugar:** espera a que se envíen todas las partes y responde con el código completo, todo junto y sin espacios. ¡La primera persona en acertar gana!`,
                    allowedMentions: { users: [codigo.creadorId] }
                });
                await canalCodigo.send('# El código es...');
                await new Promise(resolve => setTimeout(resolve, 3000));
                await iniciarCodigo(codigo);
                return;
            }

            if (customId.startsWith('sorteo:')) {
                const [, accion, sorteoId] = customId.split(':');
                const s = sorteos.find(x => x.id === sorteoId);
                if (!s) return interaction.reply({ content: 'Este sorteo ya no está disponible.', ephemeral: true });
    
                if (accion === 'entrar') {
                    // Responder de inmediato con una respuesta privada; evita depender de followUp tras deferUpdate.
                    try {
                        await interaction.deferReply({ ephemeral: true });
                    } catch (error) {
                        console.error('No se pudo reconocer la interacción del botón Participar:', error);
                        return;
                    }
    
                    try {
                        if (s.estado !== 'activo' || Date.now() >= Number(s.termina)) {
                            return await interaction.editReply('Este sorteo ya terminó.');
                        }
    
                        if (!Array.isArray(s.participantes)) s.participantes = [];
                        if (s.participantes.includes(user.id)) {
                            return await interaction.editReply('Ya estás participando en este sorteo.');
                        }
    
                        s.participantes.push(user.id);
                        guardarSorteos();
    
                        // Actualizar el mensaje público sin retrasar el reconocimiento del botón.
                        await interaction.message.edit({
                            embeds: [embedSorteo(s)],
                            components: [filaParticipar(s)]
                        });
    
                        return await interaction.editReply('🎉 ¡Ya estás participando!');
                    } catch (error) {
                        console.error('Error al procesar la participación en el sorteo:', error);
                        return interaction.editReply('No se pudo registrar tu participación. Inténtalo nuevamente.').catch(() => null);
                    }
                }
    
                if (user.id !== s.creadorId) return interaction.reply({ content: '❌ Solo quien creó este sorteo puede usar este panel.', ephemeral: true });
                if (accion === 'reclamado') {
                    s.reclamado = true;
                    guardarSorteos();
                    return interaction.update({ content: `🟢 El premio de **${s.titulo}** quedó marcado como reclamado.`, embeds: [], components: [] });
                }
                if (accion === 'reroll') {
                    if (s.estado !== 'finalizado') return interaction.reply({ content: 'Este sorteo no está finalizado.', ephemeral: true });
                    await interaction.deferUpdate();
                    s.estado = 'activo';
                    s.ganadorId = null;
                    s.termina = Date.now();
                    await finalizarSorteo(s, true);
                    return interaction.editReply({ content: '🟡 Se realizó el reroll. Revisa el nuevo ganador en el canal del sorteo.', embeds: [], components: [] });
                }
                if (accion === 'cancelar') {
                    const fila = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId(`sorteo:confirmarcancelar:${s.id}`).setLabel('Sí, cancelar').setStyle(4),
                        new ButtonBuilder().setCustomId(`sorteo:volver:${s.id}`).setLabel('Volver').setStyle(2)
                    );
                    return interaction.reply({ content: `¿Confirmas cancelar el sorteo **${s.titulo}**?`, components: [fila], ephemeral: true });
                }
                if (accion === 'confirmarcancelar') {
                    s.estado = 'cancelado';
                    if (s.timer) clearTimeout(s.timer);
                    guardarSorteos();
                    const guildObj = await client.guilds.fetch(s.guildId).catch(() => null);
                    const canalObj = guildObj ? await guildObj.channels.fetch(s.canalId).catch(() => null) : null;
                    const msg = canalObj ? await canalObj.messages.fetch(s.mensajeId).catch(() => null) : null;
                    if (msg) await msg.edit({ content: '🚫 Este sorteo fue cancelado.', embeds: [], components: [] }).catch(() => null);
                    return interaction.update({ content: '🔴 Sorteo cancelado correctamente.', components: [] });
                }
                if (accion === 'volver') return interaction.update({ content: 'Cancelación descartada.', components: [] });
            }
    
            if (customId.startsWith('postulacion:pagina:')) {
                const [, , rango, paginaTexto] = customId.split(':');
                const actor = await guild.members.fetch(user.id).catch(() => null);
                if (!esAdminPostulaciones(actor)) return interaction.reply({ content: '❌ Solo administración puede consultar postulaciones.', ephemeral: true });
                const lista = postulaciones.filter(p => p.guildId === guild.id && p.rango === rango && p.estado === 'activa');
                if (!lista.length) return interaction.update({ content: 'Ya no hay postulaciones pendientes para este rango.', embeds: [], components: [] });
                const pagina = crearPaginaPostulaciones(lista, rango, Number(paginaTexto));
                return interaction.update({
                    content: `Postulaciones pendientes: **${lista.length}** · Página **${pagina.pagina + 1}/${pagina.totalPaginas}**`,
                    embeds: pagina.embeds,
                    components: pagina.components
                });
            }

            if (customId.startsWith('postulacion:decision:')) {
                const [, , decision, id] = customId.split(':');
                const p = postulaciones.find(item => item.id === id);
                if (!p) return interaction.reply({ content: 'No se encontró esta postulación.', ephemeral: true });
                const servidorDecision = guild || await client.guilds.fetch(p.guildId).catch(() => null);
                if (!servidorDecision) return interaction.reply({ content: 'No pude encontrar el servidor de esta postulación.', ephemeral: true });
                if (user.id !== USUARIO_DECISION_POSTULACIONES_ID) {
                    return interaction.reply({ content: '❌ Este panel de decisión está asignado al responsable autorizado de postulaciones.', ephemeral: true });
                }
                if (p.estado !== 'activa') return interaction.reply({ content: 'Esta postulación ya fue procesada.', ephemeral: true });
                if (!['aceptar', 'rechazar'].includes(decision)) return interaction.reply({ content: 'Decisión no válida.', ephemeral: true });

                p.estado = decision === 'aceptar' ? 'aceptada' : 'rechazada';
                p.decididoPor = user.id;
                p.fechaDecision = formatearFecha(new Date());
                guardarPostulaciones();

                await interaction.update({
                    embeds: [crearEmbedRegistroPostulacion(p, decision === 'aceptar' ? 'La administración aceptó esta postulación.' : 'La administración rechazó esta postulación.', false)],
                    components: []
                });

                const postulante = await client.users.fetch(p.usuarioId).catch(() => null);
                if (postulante) {
                    if (decision === 'aceptar') {
                        const esMiddleman = p.rango === 'middleman';
                        const esModerador = p.rango === 'moderador';
                        const emojiRango = esMiddleman
                            ? '<:middleman:1534930961249341480>'
                            : esModerador
                                ? '<:moderador:1534930989355106385>'
                                : '';
                        const colorDM = esMiddleman ? 0x3498DB : esModerador ? 0x2ECC71 : (ROLES_POSTULACION[p.rango]?.color || 0x2ECC71);
                        const embedDM = new EmbedBuilder()
                            .setColor(colorDM)
                            .setTitle('¡Felicidades! Has sido seleccionado')
                            .setDescription(
                                `Has sido seleccionado para **${ROLES_POSTULACION[p.rango]?.nombre || p.rango}** ${emojiRango}\n\n` +
                                'Si tienes dudas, háblale a algún miembro del Staff, o consulta con Tu tio vixo o Guti.'
                            )
                            .setTimestamp();
                        if (esModerador) {
                            embedDM.addFields({
                                name: 'Cómo seguir aportando como STAFF en TGZ',
                                value: 'Si quieres seguir aportando como STAFF en TGZ, puedes revisar el archivo TXT adjunto.'
                            });
                            const recomendaciones = [
                                '# RECOMENDACIONES PARA IR AVANZANDO Y APORTANDO COMO STAFF TGZ.',
                                '',
                                '1. Reclamar tickets de reporte, soporte y ayuda.',
                                '',
                                '2. Enviar cosas en ⁠:brain:︙steal-news como leaks, si hay admin o no (viendo el temporizador que pone Sammy en el juego), etc.',
                                '',
                                '3. Moderar e ir revisando los canales.',
                                '',
                                '4. Estar en VC para ver si hay peleas o insultos.',
                                '',
                                '5. Estar activo con los Middleman; si hacen algo incorrecto, corregirlos para que sigan aprendiendo.',
                                '',
                                '6. Ayudar a la gente que va entrando, dándoles la bienvenida para que se sientan acogidos.',
                                '',
                                '7. Revisar los canales. Por ejemplo, si alguien pone en #💬︙general “vendo brainrots”, indicarle amablemente que lo publique en #💰︙trades-y-ventas.'
                            ].join('\n');
                            const archivoTXT = new AttachmentBuilder(Buffer.from(recomendaciones, 'utf8'), { name: 'recomendaciones_staff_tgz.txt' });
                            await postulante.send({ embeds: [embedDM], files: [archivoTXT] }).catch(error => console.error('No se pudo enviar el DM de aceptación:', error));
                        } else {
                            await postulante.send({ embeds: [embedDM] }).catch(error => console.error('No se pudo enviar el DM de aceptación:', error));
                        }
                    } else {
                        const embedDM = new EmbedBuilder()
                            .setColor(0xE74C3C)
                            .setTitle('Resultado de tu postulación')
                            .setDescription(
                                `Gracias por tu interés en formar parte del Staff. En esta ocasión, tu postulación para **${ROLES_POSTULACION[p.rango]?.nombre || p.rango}** no fue seleccionada.\n\n` +
                                'Puedes seguir aportando al servidor y volver a intentarlo cuando se habiliten nuevas postulaciones.'
                            )
                            .setTimestamp();
                        await postulante.send({ embeds: [embedDM] }).catch(error => console.error('No se pudo enviar el DM de rechazo:', error));
                    }
                }
                return;
            }

            if (customId === 'postulacion:iniciar') {
                if (!rangosPostulacion.length) return interaction.reply({ content: 'Por ahora no hay rangos habilitados para postulaciones. Consulta con la administración.', ephemeral: true });
                const freshMember = await guild.members.fetch(user.id).catch(() => null);
                const puedeTodos = !!freshMember && freshMember.roles.cache.has(ROLE_POSTULAR_CUALQUIER_RANGO_ID);
                const permitted = rangosPermitidosPara(freshMember);
                if (!permitted.length) return interaction.reply({ content: '❌ Tu rango actual no puede postularse a ninguno de los rangos habilitados. Solo puedes avanzar un nivel.', ephemeral: true });
                return interaction.reply({ content: puedeTodos ? 'Selecciona cualquier rango que esté habilitado para postulaciones.' : 'Selecciona el siguiente rango al que deseas postularte. Los rangos que no corresponden a tu jerarquía estarán deshabilitados.', components: [crearBotonesRangos(freshMember)], ephemeral: true });
            }
            if (customId.startsWith('postulacion:rango:')) {
                const rango = customId.split(':')[2];
                const freshMember = await guild.members.fetch(user.id).catch(() => null);
                if (!rangosPostulacion.includes(rango) || !rangosPermitidosPara(freshMember).includes(rango)) {
                    return interaction.reply({ content: '❌ No puedes postularte a ese rango. Debes avanzar solo al rango inmediatamente superior.', ephemeral: true });
                }
                const modal = new ModalBuilder().setCustomId(`postulacion:respuesta:${rango}`).setTitle(`Postulación: ${ROLES_POSTULACION[rango].nombre}`);
                const respuesta = new TextInputBuilder().setCustomId('respuesta').setLabel(`¿Por qué te quieres postular a ${ROLES_POSTULACION[rango].nombre}?`).setStyle(TextInputStyle.Paragraph).setMinLength(10).setMaxLength(1800).setRequired(true).setPlaceholder('Explica tus motivos, experiencia y qué aportarías al equipo.');
                modal.addComponents(new ActionRowBuilder().addComponents(respuesta));
                return interaction.showModal(modal);
            }
    
            if (customId.startsWith('postulacion:confirmar:') || customId.startsWith('postulacion:cancelar:') || customId.startsWith('postulacion:editar:')) {
                const partesCustom = customId.split(':');
                const accion = partesCustom[1];
                const token = partesCustom[2];
                const pending = postulacionesPendientes.get(token);
                if (!pending) return interaction.reply({ content: 'Esta postulación ya fue procesada o expiró.', ephemeral: true });
                if (pending.usuarioId !== user.id) return interaction.reply({ content: 'Esta confirmación no te pertenece.', ephemeral: true });
                if (accion === 'cancelar') {
                    postulacionesPendientes.delete(token);


                    return interaction.update({ content: 'Postulación cancelada. No se guardó.', components: [] });
                }
                if (accion === 'editar') {
                    const modal = new ModalBuilder().setCustomId(`postulacion:respuesta:${pending.rango}`).setTitle(`Postulación: ${ROLES_POSTULACION[pending.rango].nombre}`);
                    modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('respuesta').setLabel(`¿Por qué te quieres postular a ${ROLES_POSTULACION[pending.rango].nombre}?`).setStyle(TextInputStyle.Paragraph).setMinLength(10).setMaxLength(1800).setRequired(true).setValue(pending.respuesta.slice(0, 1800))));
                    postulacionesPendientes.delete(token);
                    return interaction.showModal(modal);
                }
                postulacionesPendientes.delete(token);
                const p = { id: crypto.randomUUID().slice(0, 8).toUpperCase(), guildId: pending.guildId, usuarioId: pending.usuarioId, usuarioNombre: pending.usuarioNombre, rango: pending.rango, respuesta: pending.respuesta, fecha: formatearFecha(new Date()), estado: 'activa' };
                if (pending.rango === 'moderador') {
                    p.estadisticasMiddleman = obtenerEstadisticasMiddleman(pending.usuarioId);
                }
                postulaciones.push(p);
                guardarPostulaciones();
                await logPostulacion(guild, `Nueva postulación registrada: <@${user.id}> → ${ROLES_POSTULACION[p.rango].nombre}.`, p);
                const panelEnviado = await enviarPanelDecisionPostulacion(p);
                const avisoPanel = panelEnviado
                    ? ' El panel de decisión fue enviado al responsable de postulaciones.'
                    : ' ⚠️ No se pudo entregar el panel de decisión; la administración deberá revisar los permisos de mensajes privados del responsable.';
                return interaction.update({
                    content: `✅ Tu postulación a **${ROLES_POSTULACION[p.rango].nombre}** fue enviada correctamente. La administración la revisará.${avisoPanel}`,
                    components: []
                });
            }
    
            if (customId.startsWith('modconfirm:') || customId.startsWith('modcancel:')) {
                const actorActual = await guild.members.fetch(interaction.user.id).catch(() => null);
                if (!tienePermisoModeracion(actorActual)) return interaction.reply({ content: 'No tienes permiso para gestionar sanciones.', ephemeral: true });
                const token = customId.split(':')[1];
                const pending = confirmacionesModeracion.get(token);
                if (!pending) return interaction.reply({ content: 'Esta confirmación ya no existe o expiró.', ephemeral: true });
                if (interaction.user.id !== pending.actorId) return interaction.reply({ content: '❌ Solo el moderador que inició esta operación puede confirmarla o cancelarla.', ephemeral: true });
                if (pending.usado || Date.now() > pending.expira) {
                    confirmacionesModeracion.delete(token);
                    return interaction.update({ content: '⌛ La confirmación expiró. No se aplicó ninguna acción.', components: [] });
                }
                if (customId.startsWith('modcancel:')) {
                    pending.usado = true; confirmacionesModeracion.delete(token);
                    return interaction.update({ content: 'Operación cancelada. No se aplicó ninguna sanción.', components: [] });
                }
                pending.usado = true;
                confirmacionesModeracion.delete(token);
                await interaction.update({ content: 'Aplicando sanción...', components: [] });
                try {
                    const actor = await guild.members.fetch(pending.actorId);
                    const targetUser = await client.users.fetch(pending.usuarioId);
                    const caso = await aplicarCasoModeracion(guild, actor, targetUser, pending.tipo, pending.motivo, pending.duracionMs);
                    return interaction.followUp({ content: `Sanción aplicada a <@${pending.usuarioId}>. Caso **${caso.id}**.`, ephemeral: true });
                } catch (error) {
                    return interaction.followUp({ content: `No se pudo aplicar la sanción: ${error.message}`, ephemeral: true });
                }
            }
    
            // ====================================================
            // CREAR TICKET MIDDLEMAN
            // ====================================================
    
            if (
                customId ===
                'ticket_middleman'
            ) {
    
                await interaction.deferReply({
                    ephemeral: true
                });
    
                const nombreCanal =
                    'ticket-middleman-' +
                    contadorMiddleman++;
    
                const permissionOverwrites = [
    
                    {
                        id: guild.roles.everyone.id,
                        deny: [
                            PermissionFlagsBits.ViewChannel
                        ]
                    },
    
                    {
                        id: user.id,
                        allow: [
                            PermissionFlagsBits.ViewChannel,
                            PermissionFlagsBits.SendMessages,
                            PermissionFlagsBits.AttachFiles
                        ]
                    }
    
                ];
    
                ROLES_STAFF_IDS.forEach(
                    function(rolId) {
    
                        permissionOverwrites.push({
    
                            id: rolId,
    
                            allow: [
                                PermissionFlagsBits.ViewChannel,
                                PermissionFlagsBits.SendMessages,
                                PermissionFlagsBits.AttachFiles
                            ]
    
                        });
    
                    }
                );
    
                try {
    
                    const ticketChannel =
                        await guild.channels.create({
    
                            name: nombreCanal,
                            type: 0,
                            permissionOverwrites: permissionOverwrites
    
                        });
    
                    ticketsBD.set(
                        ticketChannel.id,
                        {
    
                            tipo: 'middleman',
                            creador: user,
                            reclamadoPor: null,
                            fechaApertura: new Date(),
                            resenaHecha: false
    
                        }
                    );
    
                    const filaBotonesTicket =
                        new ActionRowBuilder()
                            .addComponents(
    
                                new ButtonBuilder()
                                    .setCustomId(
                                        'btn_reclamar'
                                    )
                                    .setLabel(
                                        'Reclamar Ticket'
                                    )
                                    .setEmoji('📜')
                                    .setStyle(
                                        BTN_STYLE.SECONDARY
                                    ),
    
                                new ButtonBuilder()
                                    .setCustomId(
                                        'btn_cerrar'
                                    )
                                    .setLabel(
                                        'Cerrar Ticket'
                                    )
                                    .setEmoji('🔒')
                                    .setStyle(
                                        BTN_STYLE.DANGER
                                    )
    
                            );
    
                    const embedBienvenida =
                        new EmbedBuilder()
                            .setTitle(
                                '🎟️ Ticket de MIDDLEMAN'
                            )
                            .setColor(0xB30609)
                            .setDescription(
                                '<@' +
                                user.id +
                                '> abrió un ticket para **middleman**. Un miembro del staff te atenderá en breve.'
                            )
                            .setFooter({
                                text:
                                    'Sistema de Tickets'
                            })
                            .setTimestamp();
    
                    const mencionesRoles =
                        ROLES_STAFF_IDS
                            .map(
                                function(id) {
                                    return '<@&' + id + '>';
                                }
                            )
                            .join(' ');
    
                    await ticketChannel.send({
    
                        content:
                            '<@' +
                            user.id +
                            '> ' +
                            mencionesRoles,
    
                        embeds: [
                            embedBienvenida
                        ],
    
                        components: [
                            filaBotonesTicket
                        ]
    
                    });
    
                    return interaction.editReply({
    
                        content:
                            '✅ Ticket creado en: <#' +
                            ticketChannel.id +
                            '>'
    
                    });
    
                } catch (err) {
    
                    console.error(err);
    
                    return interaction.editReply({
    
                        content:
                            '❌ Error al crear canal.'
    
                    });
    
                }
            }
    
            // ====================================================
            // CREAR TICKET SOPORTE
            // ====================================================
    
            if (
                [
                    'ticket_soporte',
                    'ticket_pregunta',
                    'ticket_ayuda',
                    'ticket_reportar'
                ].includes(customId)
            ) {
    
                await interaction.deferReply({
                    ephemeral: true
                });
    
                const detallesCategorias = {
    
                    ticket_soporte: {
                        nombre: 'soporte',
                        emoji: '🎫',
                        titulo: 'Ticket de SOPORTE',
                        color: 0xE74C3C
                    },
    
                    ticket_pregunta: {
                        nombre: 'pregunta',
                        emoji: '❓',
                        titulo: 'Ticket de PREGUNTA',
                        color: 0x3498DB
                    },
    
                    ticket_ayuda: {
                        nombre: 'ayuda',
                        emoji: '⚠️',
                        titulo: 'Ticket de AYUDA',
                        color: 0x2ECC71
                    },
    
                    ticket_reportar: {
                        nombre: 'reportar',
                        emoji: '🚨',
                        titulo: 'Ticket de REPORTE',
                        color: 0x95A5A6
                    }
    
                };
    
                const info =
                    detallesCategorias[customId];
    
                const nombreCanal =
                    'ticket-' +
                    info.nombre +
                    '-' +
                    contadorSoporte++;
    
                const permissionOverwrites = [
    
                    {
                        id: guild.roles.everyone.id,
                        deny: [
                            PermissionFlagsBits.ViewChannel
                        ]
                    },
    
                    {
                        id: user.id,
                        allow: [
                            PermissionFlagsBits.ViewChannel,
                            PermissionFlagsBits.SendMessages,
                            PermissionFlagsBits.AttachFiles
                        ]
                    },
    
                    {
                        id: ROLE_MIDDLEMAN_ID,
                        deny: [
                            PermissionFlagsBits.ViewChannel
                        ]
                    }
    
                ];
    
                ROLES_SOPORTE_IDS.forEach(
                    function(rolId) {
    
                        permissionOverwrites.push({
    
                            id: rolId,
    
                            allow: [
                                PermissionFlagsBits.ViewChannel,
                                PermissionFlagsBits.SendMessages,
                                PermissionFlagsBits.AttachFiles
                            ]
    
                        });
    
                    }
                );
    
                try {
    
                    const ticketChannel =
                        await guild.channels.create({
    
                            name: nombreCanal,
                            type: 0,
                            permissionOverwrites: permissionOverwrites
    
                        });
    
                    ticketsBD.set(
                        ticketChannel.id,
                        {
    
                            tipo: info.nombre,
                            creador: user,
                            reclamadoPor: null,
                            fechaApertura: new Date(),
                            resenaHecha: true
    
                        }
                    );
    
                    const filaBotonesTicket =
                        new ActionRowBuilder()
                            .addComponents(
    
                                new ButtonBuilder()
                                    .setCustomId(
                                        'btn_reclamar'
                                    )
                                    .setLabel(
                                        'Reclamar Ticket'
                                    )
                                    .setEmoji('📜')
                                    .setStyle(
                                        BTN_STYLE.SECONDARY
                                    ),
    
                                new ButtonBuilder()
                                    .setCustomId(
                                        'btn_cerrar'
                                    )
                                    .setLabel(
                                        'Cerrar Ticket'
                                    )
                                    .setEmoji('🔒')
                                    .setStyle(
                                        BTN_STYLE.DANGER
                                    )
    
                            );
    
                    const embedBienvenida =
                        new EmbedBuilder()
                            .setTitle(
                                info.emoji +
                                ' ' +
                                info.titulo
                            )
                            .setColor(0xB30609)
                            .setDescription(
                                '<@' +
                                user.id +
                                '> abrió un ticket para **' +
                                info.nombre +
                                '**. Un miembro del staff te atenderá en breve.'
                            )
                            .setFooter({
                                text:
                                    'Sistema de Soporte'
                            })
                            .setTimestamp();
    
                    const mencionesRoles =
                        ROLES_SOPORTE_IDS
                            .map(
                                function(id) {
                                    return '<@&' + id + '>';
                                }
                            )
                            .join(' ');
    
                    await ticketChannel.send({
    
                        content:
                            '<@' +
                            user.id +
                            '> ' +
                            mencionesRoles,
    
                        embeds: [
                            embedBienvenida
                        ],
    
                        components: [
                            filaBotonesTicket
                        ]
    
                    });
    
                    return interaction.editReply({
    
                        content:
                            '✅ Ticket de ' +
                            info.nombre +
                            ' creado en: <#' +
                            ticketChannel.id +
                            '>'
    
                    });
    
                } catch (err) {
    
                    console.error(err);
    
                    return interaction.editReply({
    
                        content:
                            '❌ Error al crear el canal de ticket.'
    
                    });
    
                }
            }
    
            // ====================================================
            // RECLAMAR TICKET
            // ====================================================
    
            if (
                customId ===
                'btn_reclamar'
            ) {
    
                const datos =
                    ticketsBD.get(channel.id);
    
                if (!datos) {
    
                    return interaction.reply({
    
                        content:
                            '❌ Datos de ticket no encontrados.',
    
                        ephemeral: true
    
                    });
    
                }
    
                const esAdministrador =
                    member.permissions.has(
                        PermissionFlagsBits.Administrator
                    );
    
                const tieneRolStaff =
                    ROLES_STAFF_IDS.some(
                        function(rolId) {
                            return member.roles.cache.has(rolId);
                        }
                    );
    
                if (
                    !tieneRolStaff &&
                    !esAdministrador
                ) {
    
                    return interaction.reply({
    
                        content:
                            '❌ No tienes permiso para reclamar este ticket.',
    
                        ephemeral: true
    
                    });
    
                }
    
                const esTicketSoporte = [
    
                    'soporte',
                    'pregunta',
                    'ayuda',
                    'reportar'
    
                ].includes(datos.tipo);
    
                const esMiddleman =
                    member.roles.cache.has(
                        ROLE_MIDDLEMAN_ID
                    );
    
                const tieneRolSuperior =
                    ROLES_SOPORTE_IDS.some(
                        function(rolId) {
                            return member.roles.cache.has(rolId);
                        }
                    );
    
                if (
                    esTicketSoporte &&
                    esMiddleman &&
                    !tieneRolSuperior &&
                    !esAdministrador
                ) {
    
                    return interaction.reply({
    
                        content:
                            '❌ Los Middleman sin un rol superior solo pueden reclamar tickets de **Middleman**.',
    
                        ephemeral: true
    
                    });
    
                }
    
                if (datos.reclamadoPor) {
    
                    return interaction.reply({
    
                        content:
                            '⚠️ Este ticket ya fue reclamado por <@' +
                            datos.reclamadoPor.id +
                            '>.',
    
                        ephemeral: true
    
                    });
    
                }
    
                datos.reclamadoPor =
                    user;
    
                try {
    
                    // =================================================
                    // TICKET SOPORTE
                    // =================================================
    
                    if (esTicketSoporte) {
    
                        await channel.permissionOverwrites.edit(
                            ROLE_MIDDLEMAN_ID,
                            {
                                ViewChannel: false
                            }
                        ).catch(function() {});
    
                        for (
                            const rolId
                            of ROLES_SOPORTE_IDS
                        ) {
    
                            await channel.permissionOverwrites.edit(
                                rolId,
                                {
                                    ViewChannel: true,
                                    SendMessages: true,
                                    AttachFiles: true
                                }
                            ).catch(function() {});
    
                        }
    
                        await channel.permissionOverwrites.edit(
                            datos.creador.id,
                            {
                                ViewChannel: true,
                                SendMessages: true,
                                AttachFiles: true
                            }
                        ).catch(function() {});
    
                    }
    
                    // =================================================
                    // TICKET MIDDLEMAN
                    // =================================================
    
                    else {
    
                        for (
                            const rolId
                            of ROLES_STAFF_IDS
                        ) {
    
                            if (
                                rolId ===
                                '1517988091653259364'
                            ) {
    
                                await channel.permissionOverwrites.edit(
                                    rolId,
                                    {
                                        ViewChannel: true,
                                        SendMessages: true,
                                        AttachFiles: true
                                    }
                                ).catch(function() {});
    
                            } else {
    
                                await channel.permissionOverwrites.edit(
                                    rolId,
                                    {
                                        ViewChannel: false
                                    }
                                ).catch(function() {});
    
                            }
                        }
    
                        await channel.permissionOverwrites.edit(
                            user.id,
                            {
                                ViewChannel: true,
                                SendMessages: true,
                                AttachFiles: true
                            }
                        ).catch(function() {});
    
                        await channel.permissionOverwrites.edit(
                            datos.creador.id,
                            {
                                ViewChannel: true,
                                SendMessages: true,
                                AttachFiles: true
                            }
                        ).catch(function() {});
    
                    }
    
                    if (esTicketSoporte) {
                        ticketsStaffReclamadosBD.set(user.id, (ticketsStaffReclamadosBD.get(user.id) || 0) + 1);
                        try {
                            guardarTicketsStaffReclamados();
                        } catch (error) {
                            ticketsStaffReclamadosBD.set(user.id, Math.max(0, (ticketsStaffReclamadosBD.get(user.id) || 1) - 1));
                            console.error('❌ No se pudo guardar el contador de tickets Staff:', error);
                        }
                    }

                    // Registrar una sola vez cada ticket Middleman reclamado por un usuario con rol Middleman.
                    if (datos.tipo === 'middleman' && esMiddleman) {
                        ticketsReclamadosBD.set(user.id, (ticketsReclamadosBD.get(user.id) || 0) + 1);
                        try {
                            guardarTicketsReclamados();
                        } catch (error) {
                            ticketsReclamadosBD.set(user.id, Math.max(0, (ticketsReclamadosBD.get(user.id) || 1) - 1));
                            console.error('❌ No se pudo guardar el contador de tickets reclamados:', error);
                        }
                    }

                    // =================================================
                    // ACTUALIZAR BOTÓN
                    // =================================================
    
                    const filaActualizada =
                        new ActionRowBuilder()
                            .addComponents(
    
                                new ButtonBuilder()
                                    .setCustomId(
                                        'btn_reclamar'
                                    )
                                    .setLabel(
                                        'Ticket Reclamado'
                                    )
                                    .setEmoji('📜')
                                    .setStyle(
                                        BTN_STYLE.SECONDARY
                                    )
                                    .setDisabled(true),
    
                                new ButtonBuilder()
                                    .setCustomId(
                                        'btn_cerrar'
                                    )
                                    .setLabel(
                                        'Cerrar Ticket'
                                    )
                                    .setEmoji('🔒')
                                    .setStyle(
                                        BTN_STYLE.DANGER
                                    )
    
                            );
    
                    await interaction.update({
    
                        components: [
                            filaActualizada
                        ]
    
                    });
    
                    if (esTicketSoporte) {
    
                        return channel.send({
    
                            content:
                                '📌 **Ticket reclamado por <@' +
                                user.id +
                                '>.**\n' +
                                '👥 El ticket continúa visible para todo el Staff autorizado.'
    
                        });
    
                    }
    
                    return channel.send({
    
                        content:
                            '📌 **Reclamado por <@' +
                            user.id +
                            '>.**\n' +
                            '🔒 Solo el creador, el miembro que reclamó y el rol Staff autorizado tienen acceso.'
    
                    });
    
                } catch (error) {
    
                    console.error(
                        '❌ Error al reclamar ticket:',
                        error
                    );
    
                }
            }
    
            // ====================================================
            // CERRAR TICKET
            // ====================================================
    
            if (
                customId ===
                'btn_cerrar'
            ) {
    
                const datos =
                    ticketsBD.get(channel.id);
    
                if (!datos) {
    
                    return interaction.reply({
    
                        content:
                            '❌ Datos no encontrados.',
    
                        ephemeral: true
    
                    });
    
                }
    
                if (!esStaff(member)) {
    
                    return interaction.reply({
    
                        content:
                            '❌ Solo un **Middleman o superior** puede cerrar tickets.',
    
                        ephemeral: true
    
                    });
    
                }
    
                if (!datos.reclamadoPor) {
    
                    return interaction.reply({
    
                        content:
                            '⚠️ Un encargado debe reclamar el ticket antes de cerrarlo.',
    
                        ephemeral: true
    
                    });
    
                }
    
                if (
                    datos.tipo === 'middleman' &&
                    !datos.resenaHecha
                ) {
    
                    return interaction.reply({
    content:
        '<:IMG_6389:1558214160775520336> **ESPERA** Antes de cerrar el ticket, <@' +
        datos.creador.id +
        '> debe reseñar a: <@' +
        datos.reclamadoPor.id +
        '>\nUsa `/reseñar (Middleman)` para reseñar!',
    ephemeral: false
});
    
                }
    
                const btnConfirmar =
                    new ActionRowBuilder()
                        .addComponents(
    
                            new ButtonBuilder()
                                .setCustomId(
                                    'btn_confirmar_cierre'
                                )
                                .setLabel(
                                    '⚠️ Confirmar Cierre'
                                )
                                .setStyle(
                                    BTN_STYLE.DANGER
                                )
    
                        );
    
                return interaction.reply({
    
                    content:
                        '¿Estás seguro de cerrar este ticket?',
    
                    components: [
                        btnConfirmar
                    ]
    
                });
            }
    
            // ====================================================
            // CONFIRMAR CIERRE
            // ====================================================
    
            if (
                customId ===
                'btn_confirmar_cierre'
            ) {
    
                const datos =
                    ticketsBD.get(channel.id);
    
                if (!datos) {
    
                    return interaction.reply({
    
                        content:
                            '❌ Datos del ticket no encontrados.',
    
                        ephemeral: true
    
                    });
    
                }
    
                if (!esStaff(member)) {
    
                    return interaction.reply({
    
                        content:
                            '❌ Solo un **Middleman o superior** puede cerrar tickets.',
    
                        ephemeral: true
    
                    });
    
                }
    
                if (!datos.reclamadoPor) {
    
                    return interaction.reply({
    
                        content:
                            '❌ El ticket no tiene un encargado.',
    
                        ephemeral: true
    
                    });
    
                }
    
                if (
                    datos.tipo === 'middleman' &&
                    !datos.resenaHecha
                ) {
    
                    return interaction.reply({
    
                        content:
                            '⚠️ <@' +
                            datos.creador.id +
                            '> todavía debe realizar la reseña.',
    
                        ephemeral: true
    
                    });
    
                }
    
                await interaction.update({
    
                    content:
                        '🔒 Guardando log y cerrando en 5s...',
    
                    components: []
    
                });
    
                const embedLog =
                    new EmbedBuilder()
                        .setTitle(
                            '📋 Log - ' +
                            channel.name
                        )
                        .setColor(0xB30609)
                        .addFields(
    
                            {
                                name: '👤 Creador',
                                value:
                                    '<@' +
                                    datos.creador.id +
                                    '>',
                                inline: true
                            },
    
                            {
                                name: '📌 Atendido por',
                                value:
                                    '<@' +
                                    datos.reclamadoPor.id +
                                    '>',
                                inline: true
                            },
    
                            {
                                name: '🔒 Cerrado por',
                                value:
                                    '<@' +
                                    user.id +
                                    '>',
                                inline: true
                            },
    
                            {
                                name: '🕒 Creado',
                                value:
                                    formatearFecha(
                                        datos.fechaApertura
                                    ),
                                inline: false
                            },
    
                            {
                                name: '⏰ Cerrado',
                                value:
                                    formatearFecha(
                                        new Date()
                                    ),
                                inline: false
                            }
    
                        )
                        .setTimestamp();
    
                const canalLogs =
                    guild.channels.cache.get(
                        CANAL_LOGS_ID
                    );
    
                if (canalLogs) {
    
                    const transcript = await crearTranscriptTicket(channel);
                    await canalLogs.send({
                        embeds: [embedLog],
                        files: [transcript]
                    });
    
                }
    
                setTimeout(
                    async function() {
    
                        ticketsBD.delete(
                            channel.id
                        );
    
                        await channel
                            .delete()
                            .catch(function() {});
    
                    },
                    5000
                );
            }
        }
        } catch (error) {
            console.error('❌ Error no controlado en interactionCreate:', error);
            try {
                if (!interaction.replied && !interaction.deferred) {
                    await interaction.reply({
                        content: '❌ Ocurrió un error al procesar esta acción. El error quedó registrado para diagnóstico.',
                        ephemeral: true
                    });
                } else if (interaction.deferred || interaction.replied) {
                    await interaction.followUp({
                        content: '❌ Ocurrió un error al procesar esta acción. El error quedó registrado para diagnóstico.',
                        ephemeral: true
                    });
                }
            } catch (replyError) {
                console.error('❌ No se pudo responder a la interacción fallida:', replyError);
            }
        }
    });
    
    
    // ============================================================
    // COMANDOS DE MODERACIÓN CON PREFIJO "."
    // ============================================================
    client.on('messageCreate', async (message) => {
        if (message.guild && !message.author.bot) {
            const codigoActivo = codigos.find(c =>
                c.guildId === message.guild.id &&
                c.canalId === message.channel.id &&
                c.estado === 'activo' &&
                c.indice >= c.palabras.length
            );
            if (codigoActivo && normalizarCodigo(message.content) === normalizarCodigo(codigoActivo.palabras.join(''))) {
                await finalizarCodigoConGanador(codigoActivo, message);
                return;
            }
        }
        if (message.guild && !message.author.bot && message.content.trim().toLowerCase() === 'claim') {
            const s = sorteos.find(x => x.guildId === message.guild.id && x.canalId === message.channel.id && x.estado === 'finalizado' && x.ganadorId === message.author.id && !x.reclamado);
            if (s) {
                s.reclamado = true;
                guardarSorteos();
                await message.reply('✅ ¡Tu premio quedó reclamado! El organizador ya puede confirmarlo en su panel.');
            }
        }
        if (!message.guild || message.author.bot || !message.content.startsWith('.')) return;
        const partes = message.content.trim().slice(1).split(/\s+/);
        const nombre = (partes.shift() || '').toLowerCase();
        const aliases = {
            advertir: 'advertir', sancion: 'sancion', historial: 'historial',
            kick: 'kick', ban: 'ban', timeout: 'timeout',
            quitar_sancion: 'quitar_sancion', caso: 'caso', limpiar: 'limpiar',
            comandos: 'comandos'
        };
        if (!aliases[nombre]) return;
        const member = message.member;
        const datos = {};
        const obtenerUsuario = async (arg) => {
            const id = String(arg || '').replace(/[<@!>]/g, '');
            if (!/^\d{15,22}$/.test(id)) return null;
            return message.client.users.fetch(id).catch(() => null);
        };
        if (['advertir','sancion','kick','ban','timeout'].includes(nombre)) {
            const usuario = await obtenerUsuario(partes.shift());
            if (!usuario) return message.reply('Uso: `.' + nombre + ' @usuario motivo`' + (['sancion','timeout'].includes(nombre) ? ' (duración primero: `.'+nombre+' @usuario 7d motivo`)' : ''));
            datos.usuario = usuario;
            if (['sancion','timeout'].includes(nombre)) datos.duracion = partes.shift();
            datos.motivo = partes.join(' ').trim();
        } else if (nombre === 'historial') {
            datos.usuario = await obtenerUsuario(partes.shift());
            if (!datos.usuario) return message.reply('Uso: `.historial @usuario`');
        } else if (nombre === 'caso') {
            datos.id = partes.shift();
            if (!datos.id) return message.reply('Uso: `.caso ID-DEL-CASO`');
        } else if (nombre === 'quitar_sancion') {
            datos.id = partes.shift();
            datos.motivo = partes.join(' ').trim();
            if (!datos.id || !datos.motivo) return message.reply('Uso: `.quitar_sancion ID-DEL-CASO motivo`');
        } else if (nombre === 'limpiar') {
            datos.cantidad = Number(partes.shift());
        } else if (nombre === 'comandos') {
            datos.subcomando = (partes.shift() || 'general').toLowerCase();
        }
        try {
            await ejecutarModeracion(nombre, datos, { guild: message.guild, user: message.author, member, channel: message.channel, deferred: false, replied: false }, false);
        } catch (error) {
            console.error(`Error en .${nombre}:`, error);
            await message.reply('❌ Ocurrió un error procesando el comando.').catch(() => {});
        }
    });
    
    // ============================================================
    // LOGIN
    // ============================================================
    
    const DISCORD_TOKEN = process.env.TOKEN;
    if (!DISCORD_TOKEN) {
        console.error('❌ Falta TOKEN en el archivo .env');
        process.exit(1);
    }
    
    client.login(DISCORD_TOKEN);
