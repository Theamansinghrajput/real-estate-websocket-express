const mongoose = require('mongoose')



async function dbConnection(){

    await mongoose.connect('mongodb+srv://realstate_db_user:JLP0k8hxmVJLP0k8hxmVObQzC9ObQzC9@realstate.2jerwpo.mongodb.net/realStateData?retryWrites=true&w=majority&appName=realStateData')
    console.log('db connection successful')
}

module.exports= dbConnection
