import 'dotenv/config';                     // loads .env into process.env
import { supabase } from './supabaseClient.js';

async function testConnection() {
    try {
        // 👉 Replace this with any table you know exists.
        const { data, error } = await supabase
            .from('product_types')
            .select('*')
            .limit(1);

        if (error) {
            console.error('❌ Supabase query failed:', error);
        } else {
            console.log('✅ Supabase connection works! Sample data:', data);
        }
    } catch (e) {
        console.error('❌ Unexpected error while contacting Supabase:', e);
    }
}

testConnection();
