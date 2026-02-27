const http = require("http");
const express = require("express");
const app = express();
const httpServer = http.createServer(app);
const websocketServer = require("websocket").server;

app.get("/", (req,res)=> res.sendFile(__dirname + "/index.html"))

httpServer.listen(9090, () => console.log("Listening on http://localhost:9090"))

const clients = {};
const games = {};

const wsServer = new websocketServer({
    "httpServer": httpServer
})
wsServer.on("request", request => {
    const connection = request.accept(null, request.origin);
    let clientId = null;
    
    connection.on("close", () => {
        console.log("closed! clientId: " + clientId)
        if (clientId) {
            delete clients[clientId];
            // Remove client from all games
            for (const gameId of Object.keys(games)) {
                const game = games[gameId];
                game.clients = game.clients.filter(c => c.clientId !== clientId);
            }
        }
    })
    
    connection.on("message", message => {
        try {
            const result = JSON.parse(message.utf8Data)
            //I have received a message from the client
            //a user want to create a new game
            if (result.method === "create") {
                const cId = result.clientId;
                const gameId = guid();
                games[gameId] = {
                    "id": gameId,
                    "balls": 20,
                    "clients": []
                }

                const payLoad = {
                    "method": "create",
                    "game" : games[gameId]
                }

                if (clients[cId]) {
                    const con = clients[cId].connection;
                    con.send(JSON.stringify(payLoad));
                }
            }

            if (result.method === "join") {

                const cId = result.clientId;
                const gameId = result.gameId;
                const game = games[gameId];
                if (!game) return;
                
                if (game.clients.length >= 3) 
                {
                    return;
                }
                const color =  {"0": "Red", "1": "Green", "2": "Blue"}[game.clients.length]
                game.clients.push({
                    "clientId": cId,
                    "color": color
                })
                //start the game
                if (game.clients.length === 3 && !game.started) {
                    game.started = true;
                    game.updateInterval = setInterval(() => updateGameState(gameId), 500);
                }

                const payLoad = {
                    "method": "join",
                    "game": game
                }
                game.clients.forEach(c => {
                    if (clients[c.clientId]) {
                        clients[c.clientId].connection.send(JSON.stringify(payLoad))
                    }
                })
            }
            if (result.method === "play") {
                const gameId = result.gameId;
                const ballId = result.ballId;
                const color = result.color;
                const game = games[gameId];
                if (!game) return;
                
                let state = game.state;
                if (!state)
                    state = {}
                
                state[ballId] = color;
                game.state = state;
                
            }
        } catch (err) {
            console.error("Message handling error:", err);
        }
    })

    //generate a new clientId
    clientId = guid();
    clients[clientId] = {
        "connection":  connection
    }

    const payLoad = {
        "method": "connect",
        "clientId": clientId
    }
    connection.send(JSON.stringify(payLoad))

})


function updateGameState(gameId){
    const game = games[gameId];
    if (!game) return;

    const payLoad = {
        "method": "update",
        "game": game
    }

    game.clients.forEach(c=> {
        try {
            if (clients[c.clientId] && clients[c.clientId].connection.connected) {
                clients[c.clientId].connection.send(JSON.stringify(payLoad))
            }
        } catch (err) {
            console.error("Error sending update:", err);
        }
    })
}



function S4() {
    return (((1+Math.random())*0x10000)|0).toString(16).substring(1); 
}
 
// then to call it, plus stitch in '4' in the third group
const guid = () => (S4() + S4() + "-" + S4() + "-4" + S4().substr(0,3) + "-" + S4() + "-" + S4() + S4() + S4()).toLowerCase();
 
